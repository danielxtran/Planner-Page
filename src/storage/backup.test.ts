import { describe, expect, it } from 'vitest'
import {
  BACKUP_FORMAT,
  createBackup,
  parseBackup,
  restoreBackup,
  restoreSnapshot,
  takeSnapshot,
} from './backup'
import { addCalendarSource } from './calendars'
import { db } from './db'
import { addImage, getImage } from './images'
import { saveJournalEntry } from './journal'
import { createPage, listPages } from './pages'
import { addTag } from './tags'
import { addTask, listTasks } from './tasks'

async function seed() {
  await createPage('Home', [])
  const tag = await addTag('exam')
  await addTask('Study', { tagIds: [tag.id], priority: 1 })
  await saveJournalEntry('2026-11-27', { mood: 'good' }, 'A prompt')
  const image = await addImage({
    type: 'image/png',
    data: new Uint8Array([1, 2, 3, 250]).buffer,
    width: 2,
    height: 2,
  })
  await addCalendarSource({ kind: 'google', name: 'Personal', color: 'sky', account: 'me@x.com' })
  await addCalendarSource({
    kind: 'canvas',
    name: 'Classes',
    color: 'peach',
    feedUrl: 'https://x.instructure.com/feeds/calendars/user_SECRET.ics',
  })
  return { image }
}

/** Backup → JSON text → parse, as a download-then-upload would. */
const roundTrip = async (options = {}) =>
  parseBackup(JSON.stringify((await createBackup(options)).backup))

describe('backup', () => {
  it('round-trips everything through a JSON file, images included', async () => {
    const { image } = await seed()
    const backup = await roundTrip({ includeFeedLinks: true })
    expect(backup.format).toBe(BACKUP_FORMAT)

    await Promise.all(db.tables.map((t) => t.clear()))
    await restoreBackup(backup)

    expect((await listTasks()).map((t) => [t.title, t.priority, t.tagIds.length])).toEqual([
      ['Study', 1, 1],
    ])
    expect((await listPages()).map((p) => p.name)).toEqual(['Home'])
    expect(await db.journalEntries.count()).toBe(1)
    expect(new Uint8Array((await getImage(image.id))!.data)).toEqual(new Uint8Array([1, 2, 3, 250]))
    expect(await db.calendarSources.count()).toBe(2)
  })

  it('leaves Canvas feed links (and so Canvas calendars) out unless asked', async () => {
    await seed()
    const { backup, skippedCanvas } = await createBackup()
    expect(skippedCanvas).toBe(1)
    expect(JSON.stringify(backup)).not.toContain('SECRET')
    expect(backup.tables.calendarSources?.map((s) => s.name)).toEqual(['Personal'])
  })

  it('never includes cached calendar events', async () => {
    await seed()
    const { backup } = await createBackup({ includeFeedLinks: true })
    expect(backup.tables).not.toHaveProperty('calendarEvents')
  })

  it('fills in fields an older backup lacks', async () => {
    const old = {
      format: BACKUP_FORMAT,
      version: 1,
      schema: 3,
      exportedAt: '2026-01-01T00:00:00.000Z',
      tables: {
        pages: [
          { id: 'p', userId: 'local-user', name: 'Home', rows: [], createdAt: 'x', updatedAt: 'x' },
        ],
        tasks: [{ id: 't', userId: 'local-user', title: 'Old', createdAt: 'x', updatedAt: 'x' }],
      },
    }
    await restoreBackup(parseBackup(JSON.stringify(old)))
    expect((await db.pages.get('p'))?.theme).toBe('graph')
    expect(await db.tasks.get('t')).toMatchObject({ done: false, priority: 4, tagIds: [] })
  })

  it.each([
    ['not JSON', 'hello', 'valid JSON'],
    ['another file', '{"name":"package"}', "isn't a Planner Hub backup"],
    [
      'a newer version',
      JSON.stringify({ format: BACKUP_FORMAT, version: 1, schema: 999, tables: {} }),
      'newer version',
    ],
    [
      'no pages',
      JSON.stringify({ format: BACKUP_FORMAT, version: 1, schema: 1, tables: { tasks: [] } }),
      'no pages',
    ],
    [
      'a broken layout',
      JSON.stringify({
        format: BACKUP_FORMAT,
        version: 1,
        schema: 1,
        tables: {
          pages: [{ id: 'p', rows: [{ id: 'r', columns: [{ id: 'c', width: 5, widgets: [] }] }] }],
        },
      }),
      'add up to 5',
    ],
  ])('refuses %s', (_name, text, message) => {
    expect(() => parseBackup(text)).toThrow(message)
  })

  it('restoring returns a snapshot that undoes it exactly', async () => {
    await seed()
    const before = await takeSnapshot()
    const other = {
      format: BACKUP_FORMAT,
      version: 1,
      schema: 9,
      exportedAt: '',
      tables: { pages: [{ id: 'new', name: 'Other', rows: [], createdAt: 'x', updatedAt: 'x' }] },
    }
    const undo = await restoreBackup(parseBackup(JSON.stringify(other)))
    expect((await listPages()).map((p) => p.name)).toEqual(['Other'])
    expect(await listTasks()).toEqual([])

    await restoreSnapshot(undo)
    expect(await takeSnapshot()).toEqual(before)
  })
})

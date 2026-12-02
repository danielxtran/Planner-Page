/**
 * Unit tests for the pure logic behind this round's features: subtasks,
 * row spacing and limits, page templates, widget duplication, the calendar
 * week, journal streaks and moods, and the focus-mode queue.
 */
import { Dexie } from 'dexie'
import { describe, expect, it } from 'vitest'
import { isColumnFull, setRowOptions } from './layout/operations'
import { PAGE_TEMPLATES, templateRows } from './layout/pageTemplates'
import { db } from './storage/db'
import { saveJournalEntry, type JournalEntry } from './storage/journal'
import { getNote, saveNote, type NoteDoc } from './storage/notes'
import { assertValidRows, type Row } from './storage/pages'
import { addTask, updateTask, type Task } from './storage/tasks'
import { buildAgenda } from './widgets/calendar/agenda'
import { journalStreak, moodCounts } from './widgets/journal/journalData'
import { createWidget, duplicateWidget } from './widgets/registry'
import { focusQueue, formatRemaining } from './widgets/todo/focus/focusQueue'

const stamp = '2026-01-01T00:00:00.000Z'
const doc = (text: string): NoteDoc => ({
  type: 'doc',
  content: [{ type: 'paragraph', content: [{ type: 'text', text }] }],
})

describe('subtasks', () => {
  it('saves steps on a task, cleaned up', async () => {
    const task = await addTask('Essay')
    expect(task.subtasks).toEqual([])
    const saved = await updateTask(task.id, {
      subtasks: [
        { id: 'a', title: '  Outline ', done: true },
        { id: 'b', title: 'Draft', done: false },
      ],
    })
    expect(saved.subtasks).toEqual([
      { id: 'a', title: 'Outline', done: true },
      { id: 'b', title: 'Draft', done: false },
    ])
  })

  it('refuses steps without a name or with a repeated id', async () => {
    const task = await addTask('Essay')
    await expect(
      updateTask(task.id, { subtasks: [{ id: 'a', title: ' ', done: false }] }),
    ).rejects.toThrow('needs a name')
    await expect(
      updateTask(task.id, {
        subtasks: [
          { id: 'a', title: 'One', done: false },
          { id: 'a', title: 'Two', done: false },
        ],
      }),
    ).rejects.toThrow('own id')
  })
})

describe('row spacing and widget limits', () => {
  const rows = (): Row[] => [
    {
      id: 'r',
      columns: [
        { id: 'c1', width: 6, widgets: [createWidget('todo'), createWidget('todo')] },
        { id: 'c2', width: 6, widgets: [] },
      ],
    },
  ]

  it('sets and clears a row’s spacing and limit, keeping the JSON tidy', () => {
    const set = setRowOptions(rows(), 'r', { spacing: 'roomy', maxPerColumn: 2 })
    expect(set[0]).toMatchObject({ spacing: 'roomy', maxPerColumn: 2 })
    expect(() => assertValidRows(set)).not.toThrow()

    const cleared = setRowOptions(set, 'r', { spacing: undefined, maxPerColumn: undefined })
    expect(cleared[0]).not.toHaveProperty('spacing')
    expect(cleared[0]).not.toHaveProperty('maxPerColumn')
  })

  it('knows when a column is full', () => {
    const limited = setRowOptions(rows(), 'r', { maxPerColumn: 2 })
    expect(isColumnFull(limited, 'c1')).toBe(true)
    expect(isColumnFull(limited, 'c2')).toBe(false)
    expect(isColumnFull(rows(), 'c1')).toBe(false)
  })

  it('refuses a bad spacing or limit when saving', () => {
    const bad = rows()
    bad[0].maxPerColumn = 0
    expect(() => assertValidRows(bad)).toThrow('widget limit')
    const odd = rows()
    odd[0].spacing = 'huge' as never
    expect(() => assertValidRows(odd)).toThrow('unknown spacing')
  })
})

describe('page templates', () => {
  it.each(PAGE_TEMPLATES.map((t) => [t.id]))('the %s template is a valid layout', (id) => {
    const rows = templateRows(id)
    expect(() => assertValidRows(rows)).not.toThrow()
    if (id !== 'blank')
      expect(rows.flatMap((r) => r.columns.flatMap((c) => c.widgets)).length).toBeGreaterThan(2)
  })

  it('makes fresh widgets every time, so two pages never share a note or pile', () => {
    const ids = (rows: Row[]) =>
      rows.flatMap((r) => r.columns.flatMap((c) => c.widgets.map((w) => JSON.stringify(w))))
    const first = ids(templateRows('student'))
    const second = ids(templateRows('student'))
    for (const w of first) expect(second).not.toContain(w)
  })
})

describe('duplicating a widget', () => {
  it('copies settings under a new id', async () => {
    const original = createWidget('todo', { title: 'School', filter: { due: 'next7' } })
    const copy = await duplicateWidget(original)
    expect(copy.id).not.toBe(original.id)
    expect(copy.config).toEqual(original.config)
    expect(copy.config).not.toBe(original.config)
  })

  it('gives a notes copy its own note, starting with the same text', async () => {
    const original = createWidget('notes')
    await saveNote(original.config.noteId as string, doc('Lecture 3'))
    const copy = await duplicateWidget(original)

    expect(copy.config.noteId).not.toBe(original.config.noteId)
    expect((await getNote(copy.config.noteId as string))?.doc).toEqual(doc('Lecture 3'))
  })

  it('gives a sticky-notes copy a fresh pile', async () => {
    const original = createWidget('stickies')
    const copy = await duplicateWidget(original)
    expect(copy.config.boardId).not.toBe(original.config.boardId)
  })
})

describe('calendar week', () => {
  const task = (title: string, dueDate: string): Task => ({
    id: title,
    userId: 'local-user',
    title,
    done: false,
    priority: 4,
    categoryId: null,
    dueDate,
    tagIds: [],
    subtasks: [],
    createdAt: stamp,
    updatedAt: stamp,
  })
  const base = { events: [], sources: [], sourceIds: null, showTasks: true, days: 7 }
  const today = new Date(2026, 11, 2, 12)

  it('can start on any day and keep empty days', () => {
    const week = buildAgenda({
      ...base,
      tasks: [],
      today,
      start: new Date(2026, 10, 29),
      keepEmptyDays: true,
    })
    expect(week.map((d) => d.date)).toEqual([
      '2026-11-29',
      '2026-11-30',
      '2026-12-01',
      '2026-12-02',
      '2026-12-03',
      '2026-12-04',
      '2026-12-05',
    ])
  })

  it('puts overdue tasks under today only when today is in view', () => {
    const tasks = [task('Late', '2026-11-20')]
    const thisWeek = buildAgenda({ ...base, tasks, today, start: new Date(2026, 10, 29) })
    expect(thisWeek.map((d) => [d.date, d.items[0].title, d.items[0].overdue])).toEqual([
      ['2026-12-02', 'Late', true],
    ])
    const nextWeek = buildAgenda({ ...base, tasks, today, start: new Date(2026, 11, 6) })
    expect(nextWeek).toEqual([])
  })
})

describe('journal streak and moods', () => {
  const entry = (date: string, changes: Partial<JournalEntry> = {}): JournalEntry => ({
    id: date,
    userId: 'local-user',
    date,
    doc: { type: 'doc', content: [] },
    freeDoc: { type: 'doc', content: [] },
    mood: null,
    prompt: '',
    createdAt: stamp,
    updatedAt: stamp,
    ...changes,
  })
  const byDate = (...entries: JournalEntry[]) => Object.fromEntries(entries.map((e) => [e.date, e]))

  it('counts days in a row, from today or (if today is blank) yesterday', () => {
    const entries = byDate(
      entry('2026-12-01', { mood: 'good' }),
      entry('2026-11-30', { freeDoc: doc('rambling') }),
      entry('2026-11-29', { doc: doc('answer') }),
      entry('2026-11-27', { mood: 'low' }),
    )
    expect(journalStreak(entries, '2026-12-02')).toBe(3)
    expect(
      journalStreak(
        { ...entries, ...byDate(entry('2026-12-02', { mood: 'great' })) },
        '2026-12-02',
      ),
    ).toBe(4)
    expect(journalStreak(entries, '2026-12-04')).toBe(0)
  })

  it('counts moods for one month', () => {
    const entries = byDate(
      entry('2026-12-01', { mood: 'good' }),
      entry('2026-12-02', { mood: 'good' }),
      entry('2026-12-03', { mood: 'rough' }),
      entry('2026-11-30', { mood: 'good' }),
    )
    expect(moodCounts(entries, '2026-12')).toEqual([
      { mood: 'great', count: 0 },
      { mood: 'good', count: 2 },
      { mood: 'okay', count: 0 },
      { mood: 'low', count: 0 },
      { mood: 'rough', count: 1 },
    ])
  })

  it('stores the free-write page separately from the prompt answer', async () => {
    await saveJournalEntry('2026-12-02', { doc: doc('An answer') }, 'P')
    const saved = await saveJournalEntry('2026-12-02', { freeDoc: doc('Anything else') }, 'P')
    expect(saved.doc).toEqual(doc('An answer'))
    expect(saved.freeDoc).toEqual(doc('Anything else'))
  })
})

describe('focus queue', () => {
  const t = (id: string, changes: Partial<Task>): Task => ({
    id,
    userId: 'local-user',
    title: id,
    done: false,
    priority: 4,
    categoryId: null,
    dueDate: null,
    tagIds: [],
    subtasks: [],
    createdAt: stamp,
    updatedAt: stamp,
    ...changes,
  })

  it('offers late tasks first, then today’s, then by priority', () => {
    const tasks = [
      t('low someday', {}),
      t('top someday', { priority: 1 }),
      t('due today', { dueDate: '2026-12-02' }),
      t('very late', { dueDate: '2026-11-01' }),
      t('a bit late', { dueDate: '2026-12-01' }),
      t('finished', { done: true, priority: 1 }),
    ]
    expect(focusQueue(tasks, '2026-12-02').map((x) => x.id)).toEqual([
      'very late',
      'a bit late',
      'due today',
      'top someday',
      'low someday',
    ])
  })

  it('moves skipped tasks to the back, in skip order', () => {
    const tasks = [t('a', { priority: 1 }), t('b', { priority: 2 }), t('c', { priority: 3 })]
    expect(focusQueue(tasks, '2026-12-02', ['b', 'a']).map((x) => x.id)).toEqual(['c', 'b', 'a'])
  })

  it('formats the timer', () => {
    expect(formatRemaining(25 * 60_000)).toBe('25:00')
    expect(formatRemaining(65_400)).toBe('1:06')
    expect(formatRemaining(-5)).toBe('0:00')
  })
})

it('upgrades v10 data to v11: subtasks, a free-write page, and spacing', async () => {
  await db.delete()
  const v10 = new Dexie('planner-hub')
  v10.version(10).stores({
    tasks: 'id, userId, createdAt, categoryId, *tagIds',
    journalEntries: 'id, userId, &[userId+date]',
    settings: 'id, &[userId+kind]',
  })
  await v10.table('tasks').add({ id: 't', userId: 'local-user', title: 'Old', tagIds: [] })
  await v10
    .table('journalEntries')
    .add({ id: 'j', userId: 'local-user', date: '2026-11-01', doc: doc('x') })
  await v10
    .table('settings')
    .add({ id: 's', userId: 'local-user', kind: 'appearance', palette: 'sage' })
  v10.close()

  await db.open()
  expect((await db.tasks.get('t'))?.subtasks).toEqual([])
  expect((await db.journalEntries.get('j'))?.freeDoc).toEqual({
    type: 'doc',
    content: [{ type: 'paragraph' }],
  })
  expect((await db.settings.get('s'))?.spacing).toBe('cozy')
})

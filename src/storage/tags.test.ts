import { Dexie } from 'dexie'
import { describe, expect, it } from 'vitest'
import { db } from './db'
import { addTag, cleanTagName, listTags, removeTag, restoreTag } from './tags'
import { addTask, removeTask, restoreTask, updateTask } from './tasks'

describe('tags', () => {
  it('creates tags with unique names (ignoring case and a leading #)', async () => {
    const school = await addTag('#School')
    expect(school.name).toBe('School')
    await expect(addTag('school')).rejects.toThrow('already exists')
    await expect(addTag('  # ')).rejects.toThrow('empty')
    expect((await listTags()).map((t) => t.name)).toEqual(['School'])
    expect(cleanTagName('##exam ')).toBe('exam')
  })

  it('puts tags on tasks, and refuses unknown or repeated ones', async () => {
    const exam = await addTag('exam')
    const task = await addTask('Study', { tagIds: [exam.id] })
    expect(task.tagIds).toEqual([exam.id])
    await expect(updateTask(task.id, { tagIds: ['nope'] })).rejects.toThrow('Tag not found')
    await expect(updateTask(task.id, { tagIds: [exam.id, exam.id] })).rejects.toThrow('only once')
  })

  it('deleting a tag takes it off its tasks; restoring puts it back on them', async () => {
    const a = await addTag('a')
    const b = await addTag('b')
    const one = await addTask('One', { tagIds: [a.id, b.id] })
    const two = await addTask('Two', { tagIds: [a.id] })

    const removed = await removeTag(a.id)
    expect(removed.taskIds.sort()).toEqual([one.id, two.id].sort())
    expect((await db.tasks.get(one.id))?.tagIds).toEqual([b.id])

    await restoreTag(removed)
    expect((await db.tasks.get(one.id))?.tagIds).toEqual([b.id, a.id])
    expect((await db.tasks.get(two.id))?.tagIds).toEqual([a.id])
  })

  it('a restored task drops tags deleted since', async () => {
    const tag = await addTag('gone')
    const task = await addTask('T', { tagIds: [tag.id] })
    const removedTask = await removeTask(task.id)
    await removeTag(tag.id)
    await restoreTask(removedTask)
    expect((await db.tasks.get(task.id))?.tagIds).toEqual([])
  })
})

it('upgrades v8 tasks to v9 by giving them an empty tag list', async () => {
  await db.delete()
  // Just the tasks table as v8 had it; other tables don't matter for this upgrade.
  const v8 = new Dexie('planner-hub')
  v8.version(8).stores({ tasks: 'id, userId, createdAt, categoryId' })
  await v8.table('tasks').add({
    id: 't1',
    userId: 'local-user',
    title: 'Old',
    done: false,
    priority: 4,
    categoryId: null,
    dueDate: null,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  })
  v8.close()

  await db.open()
  expect((await db.tasks.get('t1'))?.tagIds).toEqual([])
})

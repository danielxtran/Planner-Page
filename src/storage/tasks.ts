import { db } from './db'
import { LOCAL_USER_ID } from './user'

/** 1 = most urgent, 4 = lowest. */
export type Priority = 1 | 2 | 3 | 4
export const PRIORITIES: readonly Priority[] = [1, 2, 3, 4]
/** New tasks start at the lowest priority, so only the ones you flag stand out. */
export const DEFAULT_PRIORITY: Priority = 4

/** A small step inside a task, for breaking a big assignment into doable pieces. */
export interface Subtask {
  id: string
  title: string
  done: boolean
}

export const MAX_SUBTASKS = 50

export interface Task {
  id: string
  userId: string
  title: string
  done: boolean
  priority: Priority
  /** At most one category; null means uncategorized. */
  categoryId: string | null
  /**
   * A calendar date as 'yyyy-MM-dd', or null. Deliberately no time or time
   * zone: "due Friday" should stay Friday wherever and whenever you look.
   */
  dueDate: string | null
  /** Any number of custom tags (ids from the tags table), in the order they were added. */
  tagIds: string[]
  /** Steps inside the task, in order. Kept on the task itself: they only ever belong to it. */
  subtasks: Subtask[]
  /** ISO 8601 timestamps: sortable as strings and readable in JSON backups. */
  createdAt: string
  updatedAt: string
}

export type TaskDetails = Partial<Pick<Task, 'priority' | 'categoryId' | 'dueDate' | 'tagIds'>>
export type TaskChanges = Partial<Pick<Task, 'title' | 'done' | 'subtasks'>> & TaskDetails

/** All of the current user's tasks, oldest first. */
export async function listTasks(): Promise<Task[]> {
  return db.tasks.where('userId').equals(LOCAL_USER_ID).sortBy('createdAt')
}

export async function addTask(title: string, details: TaskDetails = {}): Promise<Task> {
  const now = new Date().toISOString()
  const task: Task = {
    id: crypto.randomUUID(),
    userId: LOCAL_USER_ID,
    title: cleanTitle(title),
    done: false,
    priority: details.priority ?? DEFAULT_PRIORITY,
    categoryId: details.categoryId ?? null,
    dueDate: details.dueDate ?? null,
    tagIds: details.tagIds ?? [],
    subtasks: [],
    createdAt: now,
    updatedAt: now,
  }
  validateDetails(task)

  await db.transaction('rw', db.tasks, db.categories, db.tags, async () => {
    await assertCategoryExists(task.categoryId)
    await assertTagsExist(task.tagIds)
    await db.tasks.add(task)
  })
  return task
}

export async function updateTask(id: string, changes: TaskChanges): Promise<Task> {
  // Drop keys set to undefined so they can't blank out stored fields when spread.
  const cleaned: TaskChanges = Object.fromEntries(
    Object.entries(changes).filter(([, value]) => value !== undefined),
  )
  if (cleaned.title !== undefined) cleaned.title = cleanTitle(cleaned.title)
  validateDetails(cleaned)
  if (cleaned.subtasks !== undefined) cleaned.subtasks = cleanSubtasks(cleaned.subtasks)

  // A transaction makes the read-then-write atomic, so two quick edits can't
  // interleave and lose one of the changes.
  return db.transaction('rw', db.tasks, db.categories, db.tags, async () => {
    const existing = await getOwnTask(id)
    if (cleaned.categoryId !== undefined) await assertCategoryExists(cleaned.categoryId)
    if (cleaned.tagIds !== undefined) await assertTagsExist(cleaned.tagIds)
    const updated: Task = { ...existing, ...cleaned, updatedAt: new Date().toISOString() }
    await db.tasks.put(updated)
    return updated
  })
}

/** Deletes a task and returns it, so the caller can offer undo via restoreTask. */
export async function removeTask(id: string): Promise<Task> {
  return db.transaction('rw', db.tasks, async () => {
    const existing = await getOwnTask(id)
    await db.tasks.delete(id)
    return existing
  })
}

/**
 * Puts a previously removed task back exactly as it was (same id and timestamps).
 * If its category or some of its tags were deleted in the meantime, it comes
 * back without them.
 */
export async function restoreTask(task: Task): Promise<void> {
  await db.transaction('rw', db.tasks, db.categories, db.tags, async () => {
    const categoryGone = task.categoryId !== null && !(await db.categories.get(task.categoryId))
    const tags = await db.tags.bulkGet(task.tagIds)
    await db.tasks.put({
      ...task,
      categoryId: categoryGone ? null : task.categoryId,
      tagIds: task.tagIds.filter((_, i) => tags[i]),
    })
  })
}

function cleanSubtasks(subtasks: Subtask[]): Subtask[] {
  if (!Array.isArray(subtasks)) throw new Error('Subtasks must be a list')
  if (subtasks.length > MAX_SUBTASKS) throw new Error(`A task can have up to ${MAX_SUBTASKS} steps`)
  const ids = new Set<string>()
  return subtasks.map((s) => {
    if (typeof s?.id !== 'string' || !s.id || ids.has(s.id))
      throw new Error('Each step needs its own id')
    ids.add(s.id)
    const title = typeof s.title === 'string' ? s.title.trim().slice(0, 200) : ''
    if (!title) throw new Error('A step needs a name')
    return { id: s.id, title, done: Boolean(s.done) }
  })
}

function cleanTitle(title: string): string {
  const trimmed = title.trim()
  if (!trimmed) throw new Error('Task title cannot be empty')
  return trimmed
}

function validateDetails(details: TaskDetails) {
  if (details.priority !== undefined && !PRIORITIES.includes(details.priority)) {
    throw new Error(`Priority must be 1-4, got ${details.priority}`)
  }
  if (details.dueDate != null && !isCalendarDate(details.dueDate)) {
    throw new Error(`Due date must be a real yyyy-MM-dd date, got ${details.dueDate}`)
  }
  if (details.tagIds !== undefined) {
    if (!Array.isArray(details.tagIds) || details.tagIds.some((t) => typeof t !== 'string')) {
      throw new Error('Tags must be a list of tag ids')
    }
    if (new Set(details.tagIds).size !== details.tagIds.length) {
      throw new Error('A task can have each tag only once')
    }
  }
}

/** True for real dates like 2026-02-28; false for 2026-02-30 or 'tomorrow'. */
function isCalendarDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const [year, month, day] = value.split('-').map(Number)
  const date = new Date(Date.UTC(year, month - 1, day))
  return (
    date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day
  )
}

async function assertCategoryExists(categoryId: string | null) {
  if (categoryId === null) return
  const category = await db.categories.get(categoryId)
  if (!category || category.userId !== LOCAL_USER_ID) {
    throw new Error(`Category not found: ${categoryId}`)
  }
}

async function assertTagsExist(tagIds: string[]) {
  const tags = await db.tags.bulkGet(tagIds)
  const missing = tagIds.find((_, i) => !tags[i] || tags[i].userId !== LOCAL_USER_ID)
  if (missing) throw new Error(`Tag not found: ${missing}`)
}

async function getOwnTask(id: string): Promise<Task> {
  const task = await db.tasks.get(id)
  if (!task || task.userId !== LOCAL_USER_ID) throw new Error(`Task not found: ${id}`)
  return task
}

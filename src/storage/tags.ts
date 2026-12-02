import { CATEGORY_COLORS, sameName, type CategoryColor } from './categories'
import { db } from './db'
import { LOCAL_USER_ID } from './user'

/**
 * A custom tag. Unlike a category (one per task), a task can have any number
 * of tags, so tags fit cross-cutting labels like #exam, #errand, or #waiting.
 */
export interface Tag {
  id: string
  userId: string
  name: string
  color: CategoryColor
  createdAt: string
  updatedAt: string
}

export const MAX_TAG_LENGTH = 30

/** All tags, oldest first. */
export async function listTags(): Promise<Tag[]> {
  return db.tags.where('userId').equals(LOCAL_USER_ID).sortBy('createdAt')
}

/**
 * Turns typed text into a tag name: no leading "#", no spaces at the ends.
 * Throws for an empty name.
 */
export function cleanTagName(name: string): string {
  const cleaned = name.trim().replace(/^#+/, '').trim().slice(0, MAX_TAG_LENGTH)
  if (!cleaned) throw new Error('Tag name cannot be empty')
  return cleaned
}

/** Creates a tag, picking the next palette color. Names are unique, ignoring case. */
export async function addTag(name: string): Promise<Tag> {
  const cleaned = cleanTagName(name)
  return db.transaction('rw', db.tags, async () => {
    const existing = await listTags()
    if (existing.some((t) => sameName(t.name, cleaned))) {
      throw new Error(`A tag named "${cleaned}" already exists`)
    }
    const now = new Date().toISOString()
    const tag: Tag = {
      id: crypto.randomUUID(),
      userId: LOCAL_USER_ID,
      name: cleaned,
      // Offset from categories' order, so a task's first tag rarely matches its category's color.
      color: CATEGORY_COLORS[(existing.length + 3) % CATEGORY_COLORS.length],
      createdAt: now,
      updatedAt: now,
    }
    await db.tags.add(tag)
    return tag
  })
}

/** Everything a tag removal changed, so undo can put it back. */
export interface RemovedTag {
  tag: Tag
  /** The tasks that had this tag. */
  taskIds: string[]
}

/** Deletes a tag and takes it off every task that had it. */
export async function removeTag(id: string): Promise<RemovedTag> {
  return db.transaction('rw', db.tags, db.tasks, async () => {
    const tag = await db.tags.get(id)
    if (!tag || tag.userId !== LOCAL_USER_ID) throw new Error(`Tag not found: ${id}`)
    // The *tagIds index lists each task under every tag it has, so this finds them directly.
    const tasks = await db.tasks.where('tagIds').equals(id).toArray()
    const now = new Date().toISOString()
    for (const task of tasks) {
      await db.tasks.put({ ...task, tagIds: task.tagIds.filter((t) => t !== id), updatedAt: now })
    }
    await db.tags.delete(id)
    return { tag, taskIds: tasks.map((t) => t.id) }
  })
}

/** Undoes removeTag: the tag comes back on the tasks that had it (if they still exist). */
export async function restoreTag({ tag, taskIds }: RemovedTag): Promise<void> {
  await db.transaction('rw', db.tags, db.tasks, async () => {
    await db.tags.put(tag)
    for (const task of await db.tasks.bulkGet(taskIds)) {
      if (task && !task.tagIds.includes(tag.id)) {
        await db.tasks.put({ ...task, tagIds: [...task.tagIds, tag.id] })
      }
    }
  })
}

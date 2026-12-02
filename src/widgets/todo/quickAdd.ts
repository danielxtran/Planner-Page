import type { Priority } from '../../storage/tasks'

export interface QuickAdd {
  title: string
  /** Tag names typed as #name, in order, without duplicates (ignoring case). */
  tagNames: string[]
  /** Set by !top / !high / !avg / !low (or !1 to !4); undefined if none typed. */
  priority?: Priority
}

const PRIORITY_WORDS: Record<string, Priority> = {
  top: 1,
  '1': 1,
  high: 2,
  '2': 2,
  avg: 3,
  average: 3,
  '3': 3,
  low: 4,
  '4': 4,
}

// A tag is # followed by letters, numbers, - or _, in any language (\p{L} is "any letter").
const TAG = /(^|\s)#([\p{L}\p{N}_-]+)/gu
const PRIORITY = /(^|\s)!(top|high|avg|average|low|[1-4])(?=\s|$)/giu

/**
 * Reads the quick-add shorthand, so a task can be captured in one line:
 * "Read ch. 4 #school #reading !high" is "Read ch. 4" with two tags at High.
 * If nothing but shorthand was typed ("#idea"), it's kept as the title, since
 * a task needs a name.
 */
export function parseQuickAdd(input: string): QuickAdd {
  const tagNames: string[] = []
  for (const match of input.matchAll(TAG)) {
    const name = match[2]
    if (!tagNames.some((t) => t.toLocaleLowerCase() === name.toLocaleLowerCase())) {
      tagNames.push(name)
    }
  }
  let priority: Priority | undefined
  for (const match of input.matchAll(PRIORITY)) priority = PRIORITY_WORDS[match[2].toLowerCase()]

  const title = input.replace(TAG, '$1').replace(PRIORITY, '$1').replace(/\s+/g, ' ').trim()
  if (!title) return { title: input.trim(), tagNames: [] }
  return { title, tagNames, priority }
}

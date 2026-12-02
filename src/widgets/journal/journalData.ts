import type { CategoryColor } from '../../storage/categories'
import { addDays, parseISO } from 'date-fns'
import { entryHasWriting, MOODS, type JournalEntry, type Mood } from '../../storage/journal'
import { localDate } from '../calendar/syncWindow'

/** Gentle, short prompts: easy to answer in a sentence on a tired day. */
export const PROMPTS = [
  'What made you smile today?',
  'What is one thing you finished today, however small?',
  "What's taking up the most space in your head right now?",
  'What are you looking forward to this week?',
  'Who made your day a little better?',
  'What felt hard today, and how did you get through it?',
  'What would make tomorrow feel easier?',
  'What did you learn today?',
  'What is something you want to remember about today?',
  'What are three things you are grateful for?',
  'How did you take care of yourself today?',
  'What drained your energy today? What gave you energy?',
  'If today had a title, what would it be?',
  "What's one thing you can let go of tonight?",
  'What surprised you today?',
  'What is a small win you can celebrate?',
  'What would you tell a friend who had the day you had?',
  'What did you do today just for fun?',
  "What's one thing on your mind that you could write down and set aside?",
  'Where did you feel most like yourself today?',
  'What is something kind you did or saw today?',
  'What do you want to spend more time on?',
  'What song, show, or book matched your mood today?',
  'What is one tiny step toward something you care about?',
  'What did your body need today?',
  'What are you proud of this week?',
  "What's a question you've been thinking about?",
  'Describe a moment from today in detail.',
] as const

/**
 * Today's prompt, picked from the date so it stays the same all day (and is
 * the same on every device). `shuffle` steps through the list for "Another prompt".
 */
export function promptFor(date: string, shuffle = 0): string {
  let hash = 0
  for (const char of date) hash = (hash * 31 + char.charCodeAt(0)) >>> 0
  return PROMPTS[(hash + shuffle) % PROMPTS.length]
}

/** The next prompt after `current` in the list, for "Another prompt". */
export function nextPrompt(current: string): string {
  const index = PROMPTS.indexOf(current as (typeof PROMPTS)[number])
  return PROMPTS[(index + 1) % PROMPTS.length]
}

export const MOOD_META: Record<Mood, { emoji: string; label: string; color: CategoryColor }> = {
  great: { emoji: '😄', label: 'Great', color: 'mint' },
  good: { emoji: '🙂', label: 'Good', color: 'sky' },
  okay: { emoji: '😐', label: 'Okay', color: 'butter' },
  low: { emoji: '😔', label: 'Low', color: 'lavender' },
  rough: { emoji: '😣', label: 'Rough', color: 'rose' },
}

/**
 * How many days in a row have an entry (words or a mood), counting back from
 * today. If today isn't written yet, it counts back from yesterday, so the
 * streak doesn't read 0 every morning before you've had a chance to write.
 */
export function journalStreak(entries: Record<string, JournalEntry>, today: string): number {
  let day = entryHasWriting(entries[today]) ? today : localDate(addDays(parseISO(today), -1))
  let count = 0
  while (entryHasWriting(entries[day])) {
    count++
    day = localDate(addDays(parseISO(day), -1))
  }
  return count
}

/** How many days had each mood in one month ('yyyy-MM'), in MOODS order. */
export function moodCounts(
  entries: Record<string, JournalEntry>,
  month: string,
): { mood: Mood; count: number }[] {
  const counts = new Map<Mood, number>(MOODS.map((m) => [m, 0]))
  for (const entry of Object.values(entries)) {
    if (entry.mood && entry.date.startsWith(month)) {
      counts.set(entry.mood, (counts.get(entry.mood) ?? 0) + 1)
    }
  }
  return MOODS.map((mood) => ({ mood, count: counts.get(mood) ?? 0 }))
}

/** Which writing spaces a journal widget shows. */
export const SECTIONS = [
  { id: 'both', label: 'Prompt + free write' },
  { id: 'prompt', label: 'Prompt only' },
  { id: 'free', label: 'Free write only' },
] as const
export type SectionsId = (typeof SECTIONS)[number]['id']

export function readSections(value: unknown): SectionsId {
  return SECTIONS.some((s) => s.id === value) ? (value as SectionsId) : 'both'
}

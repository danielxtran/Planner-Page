import type { Task } from '../../../storage/tasks'

/**
 * The order focus mode offers tasks in: what's late first (oldest first),
 * then what's due today, then the rest by priority, then by due date, then
 * oldest added. Tasks you skipped go to the back, in the order you skipped them.
 */
export function focusQueue(tasks: Task[], today: string, skipped: string[] = []): Task[] {
  const rank = (t: Task) => (t.dueDate && t.dueDate < today ? 0 : t.dueDate === today ? 1 : 2)
  const open = tasks
    .filter((t) => !t.done)
    .sort(
      (a, b) =>
        rank(a) - rank(b) ||
        (rank(a) === 0 ? compare(a.dueDate, b.dueDate) : 0) ||
        a.priority - b.priority ||
        compare(a.dueDate ?? '9999', b.dueDate ?? '9999') ||
        compare(a.createdAt, b.createdAt),
    )
  const later = skipped.map((id) => open.find((t) => t.id === id)).filter((t): t is Task => !!t)
  return [...open.filter((t) => !skipped.includes(t.id)), ...later]
}

function compare(a: string | null, b: string | null) {
  return (a ?? '') < (b ?? '') ? -1 : (a ?? '') > (b ?? '') ? 1 : 0
}

/** "4:05" */
export function formatRemaining(ms: number): string {
  const total = Math.max(0, Math.ceil(ms / 1000))
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`
}

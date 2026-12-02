import { PASTEL_BG } from '../../theme/pastels'
import { useTasksStore } from '../todo/tasksStore'
import type { AgendaItem } from './agenda'

interface AgendaItemRowProps {
  item: AgendaItem
  /** The day it's listed under ('yyyy-MM-dd'), used as the due date of a task made from it. */
  date: string
  /** Week view: time above the title, smaller. */
  compact?: boolean
}

/**
 * One event or task in the calendar. Events get a small "+ task" button that
 * copies them into the to-do list, due that day (an assignment from Canvas
 * becomes something you can check off).
 */
export function AgendaItemRow({ item, date, compact = false }: AgendaItemRowProps) {
  const add = useTasksStore((s) => s.add)
  // Already in the list (same title, same day)? Then there's nothing to add.
  const added = useTasksStore((s) =>
    s.tasks.some((t) => t.title === item.title.trim() && t.dueDate === date),
  )
  const time = item.time ?? (item.kind === 'task' ? 'Task' : 'All day')

  return (
    <li className={`group/item flex items-start gap-2 ${compact ? 'text-xs' : 'text-sm'}`}>
      {item.kind === 'task' ? (
        <span aria-hidden className="mt-0.5 w-4 shrink-0 text-center text-ink-soft">
          ☐
        </span>
      ) : (
        <span
          aria-hidden
          className={`mt-1.5 size-2.5 shrink-0 rounded-full border border-ink/30 ${item.color ? PASTEL_BG[item.color] : ''}`}
        />
      )}
      {/* Narrow (or compact): time above the title. Wider than 18rem: in its own column. */}
      <span className={`flex min-w-0 flex-1 flex-col ${compact ? '' : '@2xs:flex-row @2xs:gap-2'}`}>
        <span
          className={`shrink-0 text-ink-soft ${compact ? '' : 'text-xs @2xs:w-16 @2xs:text-sm'}`}
        >
          {time}
        </span>
        <span className="min-w-0 flex-1 wrap-anywhere">
          {item.url ? (
            <a
              href={item.url}
              target="_blank"
              rel="noopener noreferrer"
              className="underline decoration-dashed underline-offset-4 hover:decoration-solid"
            >
              {item.title}
              <span className="sr-only"> (opens in a new tab)</span>
            </a>
          ) : (
            item.title
          )}
          {item.overdue && (
            <span className="ml-1.5 rounded-full bg-rose px-1.5 text-xs">overdue</span>
          )}
          {item.location && !compact && (
            <span className="block text-xs text-ink-soft">{item.location}</span>
          )}
        </span>
      </span>
      {item.kind === 'event' && (
        <button
          type="button"
          disabled={added}
          onClick={() => void add(item.title, { dueDate: date })}
          aria-label={
            added
              ? `"${item.title}" is in your to-do list`
              : `Add "${item.title}" to your to-do list`
          }
          title={added ? 'Already in your to-do list' : 'Add to your to-do list'}
          className={`shrink-0 rounded-full border border-ink/25 px-1.5 text-xs disabled:border-transparent ${added ? 'text-ink-soft' : 'bg-paper group-focus-within/item:opacity-100 hover:bg-butter pointer-fine:opacity-0 pointer-fine:group-hover/item:opacity-100'}`}
        >
          {added ? '✓' : '+ task'}
        </button>
      )}
    </li>
  )
}

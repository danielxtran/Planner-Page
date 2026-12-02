import { addDays, addWeeks, format, isSameMonth, startOfWeek } from 'date-fns'
import { useState } from 'react'
import type { CalendarEvent, CalendarSource } from '../../storage/calendars'
import type { Task } from '../../storage/tasks'
import { AgendaItemRow } from './AgendaItemRow'
import { buildAgenda } from './agenda'
import { localDate } from './syncWindow'

interface WeekViewProps {
  events: CalendarEvent[]
  sources: CalendarSource[]
  tasks: Task[]
  sourceIds: string[] | null
  showTasks: boolean
  now: Date
}

/**
 * Sunday to Saturday at a glance. Seven columns when the widget is wide
 * (42rem+); one day under another when it's narrow, so nothing gets squeezed
 * into slivers.
 */
export function WeekView({ events, sources, tasks, sourceIds, showTasks, now }: WeekViewProps) {
  const thisWeek = startOfWeek(now)
  const [weekStart, setWeekStart] = useState(thisWeek)
  const days = buildAgenda({
    events,
    sources,
    tasks,
    sourceIds,
    days: 7,
    showTasks,
    today: now,
    start: weekStart,
    keepEmptyDays: true,
  })
  const today = localDate(now)
  // "Nov 2 – 8", or "Nov 30 – Dec 6" when the week crosses into the next month.
  const lastDay = addDays(weekStart, 6)
  const range = `${format(weekStart, 'MMM d')} – ${format(lastDay, isSameMonth(weekStart, lastDay) ? 'd' : 'MMM d')}`

  return (
    <div>
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => setWeekStart((w) => addWeeks(w, -1))}
          aria-label="Previous week"
          className="grid size-7 place-items-center rounded-full hover:bg-butter"
        >
          ‹
        </button>
        <p className="font-hand text-xl font-bold" aria-live="polite">
          {range}
        </p>
        <span className="flex items-center gap-1">
          {localDate(weekStart) !== localDate(thisWeek) && (
            <button
              type="button"
              onClick={() => setWeekStart(thisWeek)}
              className="rounded-full px-2 py-0.5 text-xs text-ink-soft underline decoration-dashed underline-offset-4 hover:text-ink"
            >
              This week
            </button>
          )}
          <button
            type="button"
            onClick={() => setWeekStart((w) => addWeeks(w, 1))}
            aria-label="Next week"
            className="grid size-7 place-items-center rounded-full hover:bg-butter"
          >
            ›
          </button>
        </span>
      </div>
      <ol className="grid grid-cols-1 gap-2 @2xl:grid-cols-7 @2xl:gap-1">
        {days.map((day) => {
          const isToday = day.date === today
          const date = new Date(`${day.date}T12:00:00`)
          return (
            <li
              key={day.date}
              aria-current={isToday ? 'date' : undefined}
              className={`min-w-0 rounded-sm border p-1.5 ${isToday ? 'border-ink/50 bg-lavender/40' : 'border-ink/15'}`}
            >
              <h3 className="mb-1 text-xs font-semibold">
                {format(date, 'EEE')} <span className="font-hand text-lg">{format(date, 'd')}</span>
                {isToday && <span className="sr-only"> (today)</span>}
              </h3>
              {day.items.length === 0 ? (
                <p className="text-xs text-ink-soft">
                  <span aria-hidden>·</span>
                  <span className="sr-only">Nothing</span>
                </p>
              ) : (
                <ul className="space-y-1">
                  {day.items.map((item) => (
                    <AgendaItemRow key={item.key} item={item} date={day.date} compact />
                  ))}
                </ul>
              )}
            </li>
          )
        })}
      </ol>
    </div>
  )
}

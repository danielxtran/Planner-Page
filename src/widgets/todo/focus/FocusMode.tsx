import { useEffect, useId, useRef, useState } from 'react'
import { todayString } from '../dates'
import { PRIORITY_META } from '../priority'
import { SubtaskList } from '../SubtaskList'
import { useTasks } from '../useTasks'
import { focusQueue, formatRemaining } from './focusQueue'

const MINUTES = [5, 15, 25] as const

/**
 * One task at a time, big and calm, with a timer. Everything else on the page
 * is hidden from view and from the keyboard (the app makes it `inert`), so
 * there's nothing to wander off to. Escape or "Exit focus" closes it.
 */
export function FocusMode({ onClose }: { onClose: () => void }) {
  const { tasks, loading, toggle, edit } = useTasks()
  const headingId = useId()
  const headingRef = useRef<HTMLHeadingElement>(null)
  const [skipped, setSkipped] = useState<string[]>([])
  const [cheer, setCheer] = useState<string | null>(null)
  const queue = focusQueue(tasks, todayString(), skipped)
  const task = queue[0]

  // Start reading at the heading, so screen readers announce where they are.
  useEffect(() => {
    headingRef.current?.focus()
  }, [])

  function done() {
    if (!task) return
    void toggle(task)
    setCheer(`Done: ${task.title}`)
  }

  function skip() {
    if (!task) return
    setSkipped((s) => [...s.filter((id) => id !== task.id), task.id])
    setCheer(null)
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby={headingId}
      onKeyDown={(e) => e.key === 'Escape' && onClose()}
      className="fixed inset-0 z-50 grid place-items-center overflow-y-auto bg-paper/95 p-4 backdrop-blur-sm"
    >
      <div className="widget-card w-full max-w-xl space-y-5 rounded-sm p-6 text-center">
        <h2
          id={headingId}
          ref={headingRef}
          tabIndex={-1}
          className="font-hand text-3xl font-bold focus:outline-none"
        >
          Focus
        </h2>

        {loading ? (
          <p className="text-ink-soft">Loading…</p>
        ) : !task ? (
          <p className="font-hand text-3xl">Nothing left to do. Enjoy it! 🌿</p>
        ) : (
          <div className="space-y-3">
            <p className="text-sm text-ink-soft">
              {queue.length === 1 ? 'Last one' : `1 of ${queue.length} open tasks`}
              {task.priority < 4 && ` · ${PRIORITY_META[task.priority].label} priority`}
              {task.dueDate && ` · due ${task.dueDate}`}
            </p>
            <p className="font-hand text-5xl leading-tight wrap-anywhere">{task.title}</p>
            {task.subtasks.length > 0 && (
              <div className="mx-auto max-w-sm text-left">
                <SubtaskList
                  taskTitle={task.title}
                  subtasks={task.subtasks}
                  onChange={(subtasks) => void edit(task, { subtasks })}
                />
              </div>
            )}
            <div className="flex flex-wrap justify-center gap-2">
              <button
                type="button"
                onClick={done}
                className="rounded-full bg-mint px-5 py-2 font-hand text-2xl hover:bg-mint/70"
              >
                ✓ Done
              </button>
              <button
                type="button"
                onClick={skip}
                disabled={queue.length < 2}
                className="rounded-full border border-ink/25 px-5 py-2 font-hand text-2xl hover:bg-butter disabled:opacity-50"
              >
                Skip for now →
              </button>
            </div>
          </div>
        )}

        {cheer && (
          <p role="status" className="text-sm text-ink-soft">
            {cheer} ✨
          </p>
        )}

        <FocusTimer />

        <button
          type="button"
          onClick={onClose}
          className="text-sm text-ink-soft underline decoration-dashed underline-offset-4 hover:text-ink"
        >
          Exit focus
        </button>
      </div>
    </div>
  )
}

/**
 * A simple countdown. It counts against the clock (an end time), not by
 * adding up ticks, so it stays right even when the browser slows timers in a
 * background tab.
 */
function FocusTimer() {
  const [minutes, setMinutes] = useState<number>(25)
  const [endAt, setEndAt] = useState<number | null>(null)
  const [pausedLeft, setPausedLeft] = useState<number | null>(null)
  const [now, setNow] = useState(() => Date.now())
  const [finished, setFinished] = useState(false)
  const running = endAt !== null
  const left = running ? endAt - now : (pausedLeft ?? minutes * 60_000)

  useEffect(() => {
    if (!running) return
    const timer = setInterval(() => {
      const t = Date.now()
      setNow(t)
      if (t >= endAt) {
        setEndAt(null)
        setPausedLeft(null)
        setFinished(true)
      }
    }, 250)
    return () => clearInterval(timer)
  }, [running, endAt])

  function start() {
    setFinished(false)
    setNow(Date.now())
    setEndAt(Date.now() + left)
    setPausedLeft(null)
  }

  function pause() {
    setPausedLeft(Math.max(0, (endAt ?? 0) - Date.now()))
    setEndAt(null)
  }

  function reset(next = minutes) {
    setMinutes(next)
    setEndAt(null)
    setPausedLeft(null)
    setFinished(false)
  }

  const total = minutes * 60_000
  return (
    <div className="space-y-2 rounded-sm border border-dashed border-ink/25 p-3">
      <div role="group" aria-label="Timer length" className="flex justify-center gap-1 text-sm">
        {MINUTES.map((m) => (
          <button
            key={m}
            type="button"
            aria-pressed={minutes === m}
            onClick={() => reset(m)}
            className={`rounded-full border px-2.5 py-0.5 ${minutes === m ? 'border-ink/60 bg-lavender' : 'border-dashed border-ink/30 hover:bg-paper'}`}
          >
            {m} min
          </button>
        ))}
      </div>
      <p role="timer" aria-label="Time left" className="font-hand text-5xl tabular-nums">
        {formatRemaining(left)}
      </p>
      <div aria-hidden className="mx-auto h-1.5 max-w-xs rounded-full bg-ink/10">
        <div
          className="h-full rounded-full bg-ink-soft/70"
          style={{ width: `${Math.min(100, Math.max(0, ((total - left) / total) * 100))}%` }}
        />
      </div>
      <div className="flex justify-center gap-2 text-sm">
        {running ? (
          <button
            type="button"
            onClick={pause}
            className="rounded-full bg-butter px-4 py-1 hover:bg-butter/70"
          >
            Pause
          </button>
        ) : (
          <button
            type="button"
            onClick={start}
            className="rounded-full bg-butter px-4 py-1 hover:bg-butter/70"
          >
            {pausedLeft !== null ? 'Resume' : 'Start timer'}
          </button>
        )}
        <button
          type="button"
          onClick={() => reset()}
          className="rounded-full px-4 py-1 hover:bg-paper"
        >
          Reset
        </button>
      </div>
      {finished && (
        <p role="alert" className="rounded-sm bg-mint px-3 py-1.5 text-sm">
          Time's up! Take a short break, then pick the next thing.
        </p>
      )}
    </div>
  )
}

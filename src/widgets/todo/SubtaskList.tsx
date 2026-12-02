import { useState, type KeyboardEvent } from 'react'
import { MAX_SUBTASKS, type Subtask } from '../../storage/tasks'

interface SubtaskListProps {
  /** The task's title, for accessible names ("Steps for Essay"). */
  taskTitle: string
  subtasks: Subtask[]
  /** Saves the whole new list; each call is one undo step. */
  onChange: (subtasks: Subtask[]) => void
}

/**
 * Small steps inside a task: tick them off one by one, add more as you think
 * of them. Breaking "Write essay" into "outline, draft, edit" makes a big task
 * feel startable.
 */
export function SubtaskList({ taskTitle, subtasks, onChange }: SubtaskListProps) {
  const [draft, setDraft] = useState('')

  function add() {
    const title = draft.trim()
    if (!title || subtasks.length >= MAX_SUBTASKS) return
    onChange([...subtasks, { id: crypto.randomUUID(), title, done: false }])
    setDraft('')
  }

  function handleKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'Enter') {
      e.preventDefault()
      add()
    }
  }

  return (
    <div className="mt-1 w-full basis-full space-y-1 pl-8 text-sm">
      <ul aria-label={`Steps for ${taskTitle}`} className="space-y-0.5">
        {subtasks.map((step) => (
          <li key={step.id} className="group/step flex items-center gap-2">
            <label className="flex min-w-0 flex-1 cursor-pointer items-center gap-2">
              <input
                type="checkbox"
                checked={step.done}
                onChange={() =>
                  onChange(subtasks.map((s) => (s.id === step.id ? { ...s, done: !s.done } : s)))
                }
                className="size-4 shrink-0 accent-(--color-ink-soft)"
              />
              <span
                className={`min-w-0 break-words ${step.done ? 'text-ink-soft line-through' : ''}`}
              >
                {step.title}
              </span>
            </label>
            <button
              type="button"
              onClick={() => onChange(subtasks.filter((s) => s.id !== step.id))}
              aria-label={`Delete step "${step.title}"`}
              className="grid size-6 shrink-0 place-items-center rounded-full text-ink-soft group-focus-within/step:opacity-100 hover:bg-rose hover:text-ink pointer-fine:opacity-0 pointer-fine:group-hover/step:opacity-100"
            >
              ×
            </button>
          </li>
        ))}
      </ul>
      {subtasks.length < MAX_SUBTASKS && (
        <input
          type="text"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={handleKeyDown}
          onBlur={add}
          aria-label={`Add a step to "${taskTitle}"`}
          placeholder="+ Add a step, then Enter"
          maxLength={200}
          className="w-full rounded-sm border border-dashed border-ink/25 bg-paper px-2 py-0.5 placeholder:text-ink-soft focus:border-solid focus:border-ink/50 focus:outline-none"
        />
      )}
    </div>
  )
}

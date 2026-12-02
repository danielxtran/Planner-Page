import { useState } from 'react'
import { useErrorStore } from '../state/errorStore'
import { BackupPanel } from './BackupPanel'
import { backupIsDue } from './backupReminder'
import { useFocusStore } from '../widgets/todo/focus/focusStore'
import { CustomizePanel } from './CustomizePanel'
import { UndoControls } from './UndoControls'

interface HubToolbarProps {
  editing: boolean
  onToggleEditing: () => void
}

/** Sticky bar above the grid: edit-mode toggle, Undo, Focus, backup, Customize, and any error message. */
export function HubToolbar({ editing, onToggleEditing }: HubToolbarProps) {
  const error = useErrorStore((s) => s.message)
  const clearError = useErrorStore((s) => s.clear)
  const openFocus = useFocusStore((s) => s.setOpen)
  const [backupOpen, setBackupOpen] = useState(false)
  const [customizeOpen, setCustomizeOpen] = useState(false)
  // A gentle nudge, not a nag: a small dot when there's been no backup for a week.
  const [due, setDue] = useState(() => backupIsDue())

  return (
    <div className="sticky top-0 z-30 -mx-2 mb-6 space-y-2 bg-paper/90 px-2 py-2 backdrop-blur-sm">
      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={onToggleEditing}
          className={`rounded-full border px-4 py-1.5 text-sm ${
            editing
              ? 'border-ink/60 bg-mint hover:bg-mint/70'
              : 'border-ink/25 bg-card hover:bg-butter'
          }`}
        >
          {editing ? 'Done editing' : 'Edit layout'}
        </button>
        <UndoControls />
        <button
          type="button"
          data-focus-button
          onClick={() => openFocus(true)}
          className="rounded-full border border-ink/25 bg-card px-3 py-1.5 text-sm hover:bg-butter"
        >
          <span aria-hidden>🎯 </span>Focus
        </button>
        <button
          type="button"
          aria-expanded={backupOpen}
          onClick={() => setBackupOpen((o) => !o)}
          className="relative rounded-full border border-ink/25 bg-card px-3 py-1.5 text-sm hover:bg-butter"
        >
          Backup
          {due && (
            <>
              <span
                aria-hidden
                className="absolute -top-0.5 -right-0.5 size-2.5 rounded-full border border-ink/40 bg-peach"
              />
              {/* A real space between "Backup" and this: a leading space inside the span gets trimmed. */}{' '}
              <span className="sr-only">(no backup in the last week)</span>
            </>
          )}
        </button>
        <button
          type="button"
          aria-expanded={customizeOpen}
          onClick={() => setCustomizeOpen((o) => !o)}
          className="ml-auto rounded-full border border-ink/25 bg-card px-3 py-1.5 text-sm hover:bg-butter"
        >
          <span aria-hidden>🎨 </span>Customize
        </button>
      </div>
      {customizeOpen && <CustomizePanel onClose={() => setCustomizeOpen(false)} />}
      {backupOpen && (
        <BackupPanel onClose={() => setBackupOpen(false)} onBackedUp={() => setDue(false)} />
      )}
      {error && (
        <div
          role="alert"
          className="flex items-start justify-between gap-2 rounded-sm bg-rose px-3 py-2 text-sm"
        >
          <span>{error}</span>
          <button
            type="button"
            onClick={clearError}
            aria-label="Dismiss error"
            className="grid size-6 shrink-0 place-items-center rounded-full hover:bg-card"
          >
            ×
          </button>
        </div>
      )}
    </div>
  )
}

import { formatDistanceToNow, parseISO } from 'date-fns'
import { useEffect, useState } from 'react'
import { messageOf, useErrorStore } from '../state/errorStore'
import { useUndoStore } from '../state/undoStore'
import {
  backupFileName,
  backupSummary,
  createBackup,
  parseBackup,
  restoreBackup,
  restoreSnapshot,
  type Backup,
} from '../storage/backup'
import {
  formatBytes,
  getStorageStatus,
  requestPersistentStorage,
  type StorageStatus,
} from '../storage/persistence'
import { lastBackupAt, markBackedUp } from './backupReminder'
import { reloadAll } from './reloadAll'

const SUMMARY_NAMES: Record<string, [string, string]> = {
  pages: ['page', 'pages'],
  tasks: ['task', 'tasks'],
  notes: ['note', 'notes'],
  journalEntries: ['journal entry', 'journal entries'],
  stickyNotes: ['sticky note', 'sticky notes'],
  images: ['image', 'images'],
  calendarSources: ['calendar', 'calendars'],
}

/** Download a backup file, restore from one, and keep the browser from clearing your data. */
export function BackupPanel({
  onClose,
  onBackedUp,
}: {
  onClose: () => void
  onBackedUp: () => void
}) {
  const [includeFeedLinks, setIncludeFeedLinks] = useState(false)
  const [notice, setNotice] = useState<string | null>(null)
  const [pending, setPending] = useState<Backup | null>(null)
  const [status, setStatus] = useState<StorageStatus | null>(null)
  const [last, setLast] = useState(lastBackupAt)
  const report = useErrorStore((s) => s.report)

  useEffect(() => {
    void getStorageStatus().then(setStatus)
  }, [])

  async function download() {
    try {
      const { backup, skippedCanvas } = await createBackup({ includeFeedLinks })
      const blob = new Blob([JSON.stringify(backup, null, 1)], { type: 'application/json' })
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = backupFileName()
      link.click()
      // Give the browser a moment to start the download before letting go of the file.
      setTimeout(() => URL.revokeObjectURL(url), 1000)
      setLast(markBackedUp())
      onBackedUp()
      setNotice(
        skippedCanvas > 0
          ? `Backup downloaded. ${skippedCanvas} Canvas calendar${skippedCanvas === 1 ? ' was' : 's were'} left out (no feed link); add ${skippedCanvas === 1 ? 'it' : 'them'} again after restoring.`
          : 'Backup downloaded. Keep it somewhere safe, like cloud storage.',
      )
    } catch (e) {
      report(e, "Couldn't make the backup: ")
    }
  }

  async function choose(file: File | undefined) {
    if (!file) return
    setNotice(null)
    try {
      setPending(parseBackup(await file.text()))
    } catch (e) {
      setNotice(messageOf(e))
    }
  }

  async function restore(backup: Backup) {
    setPending(null)
    try {
      const before = await restoreBackup(backup)
      // Older undo steps describe data that's no longer there, so they're dropped.
      // The one step left is "undo the restore", which brings the old data back.
      useUndoStore.setState({ entries: [] })
      useUndoStore.getState().push({
        label: 'restore backup',
        undo: async () => {
          await restoreSnapshot(before)
          reloadAll()
        },
      })
      // Remounts the hub, which closes this panel too.
      reloadAll()
    } catch (e) {
      report(e, "Couldn't restore the backup: ")
    }
  }

  async function protect() {
    await requestPersistentStorage()
    setStatus(await getStorageStatus())
  }

  return (
    <div
      role="group"
      aria-label="Backup"
      onKeyDown={(e) => e.key === 'Escape' && onClose()}
      className="space-y-3 rounded-sm border border-dashed border-ink/25 bg-card p-3 text-sm"
    >
      <div className="space-y-1.5">
        <p className="font-hand text-2xl font-bold">Back up</p>
        <p className="text-ink-soft">
          Everything lives in this browser. A backup file keeps it safe if browser data gets cleared
          or you switch computers.
          {last && ` Last backup: ${formatDistanceToNow(parseISO(last), { addSuffix: true })}.`}
        </p>
        <label className="flex items-center gap-2">
          <input
            type="checkbox"
            checked={includeFeedLinks}
            onChange={(e) => setIncludeFeedLinks(e.target.checked)}
            className="size-4 accent-(--color-ink-soft)"
          />
          Include Canvas feed links (they work like passwords: keep that file private)
        </label>
        <button
          type="button"
          onClick={() => void download()}
          className="rounded-full bg-mint px-3 py-1 hover:bg-mint/70"
        >
          Download backup
        </button>
      </div>

      <div className="space-y-1.5">
        <p className="font-hand text-2xl font-bold">Restore</p>
        {pending ? (
          <div role="alert" className="space-y-2 rounded-sm bg-butter px-3 py-2">
            <p>
              Replace everything here with the backup from{' '}
              {pending.exportedAt
                ? formatDistanceToNow(parseISO(pending.exportedAt), { addSuffix: true })
                : 'this file'}
              {describe(backupSummary(pending))}? You can undo this right after.
            </p>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => void restore(pending)}
                className="rounded-full bg-rose px-3 py-1 hover:bg-rose/70"
              >
                Replace my data
              </button>
              <button
                type="button"
                onClick={() => setPending(null)}
                className="rounded-full px-3 py-1 hover:bg-card"
              >
                Cancel
              </button>
            </div>
          </div>
        ) : (
          <label className="inline-block cursor-pointer rounded-full border border-ink/30 bg-paper px-3 py-1 focus-within:outline-2 focus-within:outline-ink hover:bg-butter">
            Restore from a backup file…
            <input
              type="file"
              accept="application/json,.json"
              className="sr-only"
              onChange={(e) => {
                void choose(e.target.files?.[0])
                e.target.value = ''
              }}
            />
          </label>
        )}
      </div>

      {status && (
        <p className="text-ink-soft">
          {status.usage !== null && `Using ${formatBytes(status.usage)}. `}
          {status.persisted === true ? (
            'This browser has promised not to clear your data on its own.'
          ) : status.persisted === false ? (
            <>
              The browser may clear this data if your disk gets full.{' '}
              <button
                type="button"
                onClick={() => void protect()}
                className="text-ink underline decoration-dashed underline-offset-4"
              >
                Ask it to keep my data
              </button>
            </>
          ) : null}
        </p>
      )}

      {notice && (
        <p role="status" className="rounded-sm bg-sky px-3 py-2">
          {notice}
        </p>
      )}

      <div className="flex justify-end">
        <button type="button" onClick={onClose} className="rounded-full px-3 py-1 hover:bg-paper">
          Close
        </button>
      </div>
    </div>
  )
}

/** " (3 pages, 12 tasks, 2 notes)" */
function describe(counts: Record<string, number>): string {
  const parts = Object.entries(SUMMARY_NAMES)
    .filter(([name]) => counts[name])
    .map(([name, [one, many]]) => `${counts[name]} ${counts[name] === 1 ? one : many}`)
  return parts.length ? ` (${parts.join(', ')})` : ''
}

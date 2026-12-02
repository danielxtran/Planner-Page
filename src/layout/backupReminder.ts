/** When the last backup was downloaded, per browser. Only drives the reminder. */
const LAST_BACKUP_KEY = 'planner-hub:last-backup'
/** After this long without a backup, the Backup button gets a gentle dot. */
export const BACKUP_REMINDER_DAYS = 7

export function lastBackupAt(): string | null {
  try {
    return localStorage.getItem(LAST_BACKUP_KEY)
  } catch {
    return null
  }
}

export function backupIsDue(now = Date.now()): boolean {
  const last = lastBackupAt()
  return !last || now - Date.parse(last) > BACKUP_REMINDER_DAYS * 86_400_000
}

/** Records a backup as just made. Returns its time. */
export function markBackedUp(): string {
  const now = new Date().toISOString()
  try {
    localStorage.setItem(LAST_BACKUP_KEY, now)
  } catch {
    // No storage, no reminder bookkeeping. The backup itself still downloaded.
  }
  return now
}

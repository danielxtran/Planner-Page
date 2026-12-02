/**
 * Browser storage can be cleared by the browser itself when the disk runs low,
 * unless the site is marked "persistent". These wrap the Storage API that asks
 * for that and reports space used. Every call is optional: older browsers lack it.
 */

export interface StorageStatus {
  /** true: the browser won't clear it on its own. null: this browser can't say. */
  persisted: boolean | null
  /** Bytes used by this site, if the browser reports it. */
  usage: number | null
}

export async function getStorageStatus(): Promise<StorageStatus> {
  const storage = typeof navigator !== 'undefined' ? navigator.storage : undefined
  const [persisted, estimate] = await Promise.all([
    storage?.persisted ? storage.persisted().catch(() => null) : null,
    storage?.estimate ? storage.estimate().catch(() => null) : null,
  ])
  return { persisted, usage: estimate?.usage ?? null }
}

/**
 * Asks the browser to keep this site's data. Some browsers show a prompt,
 * others decide on their own (Chrome grants it to sites you use often or bookmark).
 */
export async function requestPersistentStorage(): Promise<boolean> {
  const storage = typeof navigator !== 'undefined' ? navigator.storage : undefined
  if (!storage?.persist) return false
  return storage.persist().catch(() => false)
}

/** "2.4 MB" */
export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

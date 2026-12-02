import { db } from './db'
import { assertValidRows, type Row } from './pages'
import { LOCAL_USER_ID } from './user'

/**
 * Backups: everything in the hub as one JSON file you can keep somewhere safe.
 * Browser storage can be wiped (clearing site data, a new computer), so this
 * is the "save game" that survives it.
 */

export const BACKUP_FORMAT = 'planner-hub-backup'
/** The backup file's own format version. Bump it if the file's layout changes. */
export const BACKUP_VERSION = 1

/**
 * Tables that go in a backup. calendarEvents is left out on purpose: it's a
 * cache of your calendars, refilled by the next sync.
 */
const BACKUP_TABLES = [
  'pages',
  'tasks',
  'categories',
  'tags',
  'notes',
  'journalEntries',
  'stickyBoards',
  'stickyNotes',
  'images',
  'calendarSources',
  'settings',
] as const
type BackupTable = (typeof BACKUP_TABLES)[number]

/** Every table, including caches: what undo needs to put things back exactly. */
const ALL_TABLES = [...BACKUP_TABLES, 'calendarEvents'] as const
type AnyTable = (typeof ALL_TABLES)[number]

type Rows = Record<string, unknown>[]

export interface Backup {
  format: typeof BACKUP_FORMAT
  version: number
  /** The database version that wrote it; a backup from a newer app is refused. */
  schema: number
  exportedAt: string
  tables: Partial<Record<BackupTable, Rows>>
}

/** A raw copy of every table, kept in memory so a restore can be undone. */
export type Snapshot = Record<AnyTable, Rows>

const table = (name: AnyTable) => db.table<Record<string, unknown>>(name)

export async function takeSnapshot(): Promise<Snapshot> {
  return db.transaction('r', ALL_TABLES.map(table), async () => {
    const entries = await Promise.all(
      ALL_TABLES.map(async (name) => [name, await table(name).toArray()] as const),
    )
    return Object.fromEntries(entries) as Snapshot
  })
}

/** Replaces everything with a snapshot, in one transaction: all of it or none of it. */
export async function restoreSnapshot(snapshot: Snapshot): Promise<void> {
  await db.transaction('rw', ALL_TABLES.map(table), async () => {
    for (const name of ALL_TABLES) {
      await table(name).clear()
      await table(name).bulkAdd(snapshot[name] ?? [])
    }
  })
}

export interface CreatedBackup {
  backup: Backup
  /** Canvas calendars left out because their private feed links weren't included. */
  skippedCanvas: number
}

/**
 * Builds a backup of everything. Canvas feed links work like passwords, so
 * they're only included when asked; without them, Canvas calendars are left
 * out (they couldn't sync anyway) and you paste the link again after restoring.
 */
export async function createBackup({ includeFeedLinks = false } = {}): Promise<CreatedBackup> {
  const snapshot = await takeSnapshot()
  const mine = (rows: Rows) => rows.filter((r) => r.userId === LOCAL_USER_ID)
  const tables: Backup['tables'] = {}
  let skippedCanvas = 0
  for (const name of BACKUP_TABLES) {
    let rows = mine(snapshot[name])
    if (name === 'images') {
      // JSON can't hold raw bytes, so pictures travel as base64 text.
      rows = rows.map(({ data, ...rest }) => ({
        ...rest,
        dataBase64: toBase64(data as ArrayBuffer),
      }))
    }
    if (name === 'calendarSources' && !includeFeedLinks) {
      skippedCanvas = rows.filter((r) => r.kind === 'canvas').length
      rows = rows.filter((r) => r.kind !== 'canvas')
    }
    tables[name] = rows
  }
  return {
    backup: {
      format: BACKUP_FORMAT,
      version: BACKUP_VERSION,
      schema: db.verno,
      exportedAt: new Date().toISOString(),
      tables,
    },
    skippedCanvas,
  }
}

export function backupFileName(date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0')
  return `planner-hub-backup-${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}.json`
}

/** Row counts, for the "this backup has 12 tasks, 3 pages…" summary before restoring. */
export function backupSummary(backup: Backup): Partial<Record<BackupTable, number>> {
  return Object.fromEntries(
    Object.entries(backup.tables).map(([name, rows]) => [name, rows?.length ?? 0]),
  )
}

/**
 * Reads a backup file's text and checks it thoroughly before anything is
 * replaced. Throws a readable message for anything that isn't a usable backup.
 */
export function parseBackup(text: string): Backup {
  let data: unknown
  try {
    data = JSON.parse(text)
  } catch {
    throw new Error("That file isn't a Planner Hub backup (it isn't valid JSON)")
  }
  if (!isObject(data) || data.format !== BACKUP_FORMAT) {
    throw new Error("That file isn't a Planner Hub backup")
  }
  if (typeof data.version !== 'number' || data.version > BACKUP_VERSION) {
    throw new Error('That backup was made by a newer version of Planner Hub')
  }
  if (typeof data.schema !== 'number' || data.schema > db.verno) {
    throw new Error('That backup was made by a newer version of Planner Hub')
  }
  if (!isObject(data.tables)) throw new Error('That backup has no data in it')

  const tables: Backup['tables'] = {}
  for (const name of BACKUP_TABLES) {
    const rows = data.tables[name]
    if (rows === undefined) continue
    if (!Array.isArray(rows) || !rows.every(isObject)) {
      throw new Error(`The backup's ${name} aren't readable`)
    }
    const ids = new Set<string>()
    for (const row of rows) {
      if (typeof row.id !== 'string' || !row.id) throw new Error(`A row in ${name} has no id`)
      if (ids.has(row.id)) throw new Error(`The backup has two ${name} with the same id`)
      ids.add(row.id)
    }
    tables[name] = rows
  }
  // Layouts are checked like any save, so a damaged backup can't break the page.
  for (const page of tables.pages ?? []) assertValidRows(page.rows as Row[])
  if (!tables.pages?.length) throw new Error('That backup has no pages in it')
  for (const image of tables.images ?? []) {
    if (typeof image.dataBase64 !== 'string') throw new Error('An image in the backup is damaged')
  }
  return {
    format: BACKUP_FORMAT,
    version: data.version,
    schema: data.schema,
    exportedAt: typeof data.exportedAt === 'string' ? data.exportedAt : '',
    tables,
  }
}

/**
 * Replaces everything in the hub with a backup's contents, in one transaction.
 * Returns a snapshot of what was there before, so the restore can be undone.
 */
export async function restoreBackup(backup: Backup): Promise<Snapshot> {
  const before = await takeSnapshot()
  const restored = Object.fromEntries(ALL_TABLES.map((name) => [name, [] as Rows])) as Snapshot
  for (const name of BACKUP_TABLES) {
    restored[name] = (backup.tables[name] ?? []).map((row) => fillDefaults(name, row))
  }
  await restoreSnapshot(restored)
  return before
}

/**
 * Brings a row up to today's shape. A backup made by an older version may be
 * missing fields that were added since; this fills them like the database
 * upgrades did. Every row is also made this user's.
 */
function fillDefaults(name: BackupTable, row: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = { ...row, userId: LOCAL_USER_ID }
  switch (name) {
    case 'tasks':
      out.done ??= false
      out.priority ??= 4
      out.categoryId ??= null
      out.dueDate ??= null
      out.tagIds ??= []
      out.subtasks ??= []
      break
    case 'journalEntries':
      out.freeDoc ??= { type: 'doc', content: [{ type: 'paragraph' }] }
      break
    case 'pages':
      out.theme ??= 'graph'
      break
    case 'images': {
      const { dataBase64, ...rest } = out
      return { ...rest, data: fromBase64(dataBase64 as string) }
    }
    case 'calendarSources':
      // Nothing cached came along, so each calendar syncs fresh next time.
      out.lastSyncedAt = null
      out.lastError = null
      break
  }
  return out
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function toBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer)
  let binary = ''
  // In chunks: passing a whole photo to String.fromCharCode at once overflows the call stack.
  for (let i = 0; i < bytes.length; i += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
  }
  return btoa(binary)
}

function fromBase64(text: string): ArrayBuffer {
  let binary: string
  try {
    binary = atob(text)
  } catch {
    throw new Error('An image in the backup is damaged')
  }
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i)
  return bytes.buffer
}

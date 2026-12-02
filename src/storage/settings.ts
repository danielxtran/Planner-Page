import { db } from './db'
import { LOCAL_USER_ID } from './user'

/**
 * Look-and-feel settings for the whole hub (not per page): text size, page
 * width, and color palette. Stored like any other data, so they're in backups
 * and will follow you to another device once there's syncing.
 */
export const TEXT_SIZES = ['sm', 'md', 'lg', 'xl'] as const
export const PAGE_WIDTHS = ['cozy', 'wide'] as const
/** 'theme' means "use the page theme's own colors". */
export const PALETTES = ['theme', 'pastel', 'warm', 'sage', 'ocean', 'berry', 'night'] as const
/** Space between widgets and rows, for the whole hub (a row can override it). */
export const SPACINGS = ['compact', 'cozy', 'roomy'] as const

export type TextSize = (typeof TEXT_SIZES)[number]
export type PageWidth = (typeof PAGE_WIDTHS)[number]
export type Palette = (typeof PALETTES)[number]
export type Spacing = (typeof SPACINGS)[number]

export interface Appearance {
  textSize: TextSize
  pageWidth: PageWidth
  palette: Palette
  spacing: Spacing
}

export const DEFAULT_APPEARANCE: Appearance = {
  textSize: 'md',
  pageWidth: 'cozy',
  palette: 'theme',
  spacing: 'cozy',
}

/**
 * One row per kind of setting per user ('appearance' for now). `kind` leaves
 * room for other settings later without another table.
 */
export interface SettingsRecord extends Appearance {
  id: string
  userId: string
  kind: 'appearance'
  createdAt: string
  updatedAt: string
}

/** Reads stored values one by one, falling back to the default for anything unknown. */
export function readAppearance(
  raw: Partial<Record<keyof Appearance, unknown>> | undefined,
): Appearance {
  const pick = <T extends string>(value: unknown, options: readonly T[], fallback: T) =>
    options.includes(value as T) ? (value as T) : fallback
  return {
    textSize: pick(raw?.textSize, TEXT_SIZES, DEFAULT_APPEARANCE.textSize),
    pageWidth: pick(raw?.pageWidth, PAGE_WIDTHS, DEFAULT_APPEARANCE.pageWidth),
    palette: pick(raw?.palette, PALETTES, DEFAULT_APPEARANCE.palette),
    spacing: pick(raw?.spacing, SPACINGS, DEFAULT_APPEARANCE.spacing),
  }
}

async function findRecord(): Promise<SettingsRecord | undefined> {
  return db.settings.where('[userId+kind]').equals([LOCAL_USER_ID, 'appearance']).first()
}

/** The saved appearance, or the defaults if nothing was ever changed. */
export async function getAppearance(): Promise<Appearance> {
  return readAppearance(await findRecord())
}

export async function saveAppearance(changes: Partial<Appearance>): Promise<Appearance> {
  for (const [key, value] of Object.entries(changes) as [keyof Appearance, string][]) {
    if (readAppearance({ [key]: value })[key] !== value) {
      throw new Error(`Unknown ${key}: ${String(value)}`)
    }
  }
  // Read, merge, and write inside one transaction. Reading first and writing
  // later would let two quick clicks each start from the same old settings,
  // and the second save would quietly undo the first.
  return db.transaction('rw', db.settings, async () => {
    const existing = await findRecord()
    const next = readAppearance({ ...readAppearance(existing), ...changes })
    const now = new Date().toISOString()
    const record: SettingsRecord = existing
      ? { ...existing, ...next, updatedAt: now }
      : {
          id: crypto.randomUUID(),
          userId: LOCAL_USER_ID,
          kind: 'appearance',
          ...next,
          createdAt: now,
          updatedAt: now,
        }
    await db.settings.put(record)
    return next
  })
}

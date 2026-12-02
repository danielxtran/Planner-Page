import { useEffect } from 'react'
import { create } from 'zustand'
import { useErrorStore } from '../state/errorStore'
import { onReset } from '../state/resetRegistry'
import { useUndoStore } from '../state/undoStore'
import {
  DEFAULT_APPEARANCE,
  getAppearance,
  saveAppearance,
  type Appearance,
} from '../storage/settings'

/**
 * A copy of the appearance in localStorage, read by main.tsx before the first
 * paint, so a big-text or sage-green hub doesn't flash small and pastel first.
 */
export const APPEARANCE_CACHE_KEY = 'planner-hub:appearance'

interface AppearanceState extends Appearance {
  status: 'idle' | 'loading' | 'ready' | 'error'
  ensureLoaded: () => Promise<void>
  /** Shows the change at once, saves it, and records an undo step. */
  update: (changes: Partial<Appearance>) => Promise<void>
}

const initial = { status: 'idle' as const, ...DEFAULT_APPEARANCE }

const LABELS: Record<keyof Appearance, string> = {
  textSize: 'change text size',
  pageWidth: 'change page width',
  palette: 'change colors',
  spacing: 'change spacing',
}

export const useAppearanceStore = create<AppearanceState>()((set, get) => ({
  ...initial,

  ensureLoaded: async () => {
    if (get().status !== 'idle') return
    set({ status: 'loading' })
    try {
      set({ status: 'ready', ...(await getAppearance()) })
    } catch (e) {
      set({ status: 'error' })
      useErrorStore.getState().report(e, "Couldn't load your settings: ")
    }
  },

  update: async (changes) => {
    const { textSize, pageWidth, palette, spacing } = get()
    const before: Appearance = { textSize, pageWidth, palette, spacing }
    const keys = (Object.keys(changes) as (keyof Appearance)[]).filter(
      (k) => changes[k] !== before[k],
    )
    if (keys.length === 0) return
    set(changes)
    useErrorStore.getState().clear()
    try {
      await saveAppearance(changes)
      const previous = Object.fromEntries(keys.map((k) => [k, before[k]])) as Partial<Appearance>
      useUndoStore.getState().push({
        label: LABELS[keys[0]],
        undo: async () => {
          await saveAppearance(previous)
          set(previous)
        },
      })
    } catch (e) {
      set(before)
      useErrorStore.getState().report(e, "Couldn't save that setting: ")
    }
  },
}))

onReset(() => useAppearanceStore.setState(initial))

/**
 * Loads the settings and mirrors them onto <html> as data attributes, where
 * the CSS (index.css, theme.css) turns them into a root font size, a page
 * width, and palette colors. Also keeps the localStorage copy current.
 */
export function useApplyAppearance() {
  const ensureLoaded = useAppearanceStore((s) => s.ensureLoaded)
  const status = useAppearanceStore((s) => s.status)
  const ready = status === 'ready'
  const textSize = useAppearanceStore((s) => s.textSize)
  const pageWidth = useAppearanceStore((s) => s.pageWidth)
  const palette = useAppearanceStore((s) => s.palette)
  const spacing = useAppearanceStore((s) => s.spacing)

  // Also after a backup restore resets the store to 'idle', so restored settings show.
  useEffect(() => {
    if (status === 'idle') void ensureLoaded()
  }, [status, ensureLoaded])

  useEffect(() => {
    // Until the real settings load, keep whatever main.tsx painted from the cache.
    if (!ready) return
    const root = document.documentElement
    root.dataset.textSize = textSize
    root.dataset.pageWidth = pageWidth
    root.dataset.spacing = spacing
    if (palette === 'theme') delete root.dataset.palette
    else root.dataset.palette = palette
    try {
      localStorage.setItem(
        APPEARANCE_CACHE_KEY,
        JSON.stringify({ textSize, pageWidth, palette, spacing }),
      )
    } catch {
      // Only a speed-up for the next load; fine to skip.
    }
  }, [ready, textSize, pageWidth, palette, spacing])
}

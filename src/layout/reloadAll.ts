import { create } from 'zustand'
import { useErrorStore } from '../state/errorStore'
import { resetAllStores } from '../state/resetRegistry'

/**
 * A counter the app uses as the hub's React key. Bumping it remounts the whole
 * hub, so every widget starts over and reads the data fresh, with no stale copy
 * left in an editor or a half-typed box.
 */
export const useDataEpoch = create<{ epoch: number }>()(() => ({ epoch: 0 }))

/**
 * Forgets everything held in memory and shows what's in storage now. Used after
 * replacing all the data (restoring a backup, or undoing that).
 */
export function reloadAll() {
  resetAllStores()
  useErrorStore.getState().clear()
  useDataEpoch.setState((s) => ({ epoch: s.epoch + 1 }))
}

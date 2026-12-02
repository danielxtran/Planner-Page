/**
 * Lets the app forget everything held in memory (after restoring a backup)
 * without importing every store up front. Each store registers its own reset
 * when its module first loads; a store whose widget never loaded has nothing
 * to forget, so it never needs importing. That keeps lazily loaded widgets
 * (calendar, journal) out of the main bundle.
 */
const resets = new Set<() => void>()

export function onReset(reset: () => void) {
  resets.add(reset)
}

export function resetAllStores() {
  for (const reset of resets) reset()
}

import { useApplyAppearance } from './layout/appearanceStore'
import { Hub } from './layout/Hub'
import { useDataEpoch } from './layout/reloadAll'
import { FocusMode } from './widgets/todo/focus/FocusMode'
import { useFocusStore } from './widgets/todo/focus/focusStore'

function App() {
  // Restoring a backup bumps this, which remounts the hub with the restored data.
  const epoch = useDataEpoch((s) => s.epoch)
  useApplyAppearance()
  const focusOpen = useFocusStore((s) => s.open)
  const setFocusOpen = useFocusStore((s) => s.setOpen)

  function closeFocus() {
    setFocusOpen(false)
    // Back to the button that opened it, so keyboard users keep their place.
    setTimeout(() => document.querySelector<HTMLElement>('[data-focus-button]')?.focus())
  }

  return (
    <>
      {/* While focus mode is open, the hub behind it can't be clicked, tabbed into, or read out. */}
      <main inert={focusOpen} className="mx-auto max-w-(--page-width) px-4 py-10 sm:px-6">
        <header className="mb-4">
          <h1 className="font-hand text-6xl font-bold">Planner Hub</h1>
          <p className="mt-1 text-ink-soft">
            Your cozy little corner for to-dos, notes, and plans.
          </p>
        </header>
        <Hub key={epoch} />
      </main>
      {focusOpen && <FocusMode onClose={closeFocus} />}
    </>
  )
}

export default App

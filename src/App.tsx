import { useApplyAppearance } from './layout/appearanceStore'
import { Hub } from './layout/Hub'
import { useDataEpoch } from './layout/reloadAll'

function App() {
  // Restoring a backup bumps this, which remounts the hub with the restored data.
  const epoch = useDataEpoch((s) => s.epoch)
  useApplyAppearance()
  return (
    <main className="mx-auto max-w-(--page-width) px-4 py-10 sm:px-6">
      <header className="mb-4">
        <h1 className="font-hand text-6xl font-bold">Planner Hub</h1>
        <p className="mt-1 text-ink-soft">Your cozy little corner for to-dos, notes, and plans.</p>
      </header>
      <Hub key={epoch} />
    </main>
  )
}

export default App

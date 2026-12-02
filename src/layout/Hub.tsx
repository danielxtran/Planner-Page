import { useEffect, useState } from 'react'
import { resolveTheme, THEME_CACHE_KEY } from '../theme/themes'
import { HubToolbar } from './HubToolbar'
import { LayoutGrid } from './LayoutGrid'
import { useLayoutStore } from './layoutStore'
import { addRow } from './operations'
import { PageTabs } from './PageTabs'
import { useQuickAddShortcut } from './useQuickAddShortcut'

/** The hub: page tabs, toolbar, and the open page's widget grid, with an edit mode for rearranging it. */
export function Hub() {
  const status = useLayoutStore((s) => s.status)
  const rows = useLayoutStore((s) => s.rows)
  const pageId = useLayoutStore((s) => s.pageId)
  const commit = useLayoutStore((s) => s.commit)
  const ensureLoaded = useLayoutStore((s) => s.ensureLoaded)
  const theme = resolveTheme(useLayoutStore((s) => s.theme))
  const pageName = useLayoutStore((s) => s.pages.find((p) => p.id === s.pageId)?.name)
  // Normal use stays free of handles and outlines, so nothing gets dragged by accident.
  const [editing, setEditing] = useState(false)

  useEffect(() => {
    void ensureLoaded()
  }, [ensureLoaded])

  // The theme is an attribute on <html>, so its CSS variables reach the whole
  // page, including the body's paper background outside the React tree.
  useEffect(() => {
    document.documentElement.dataset.theme = theme
    try {
      localStorage.setItem(THEME_CACHE_KEY, theme)
    } catch {
      // Only a speed-up for the next load; fine to skip.
    }
    return () => {
      delete document.documentElement.dataset.theme
    }
  }, [theme])

  // The browser tab names the open page: "School · Planner Hub".
  useEffect(() => {
    document.title = pageName ? `${pageName} · Planner Hub` : 'Planner Hub'
  }, [pageName])

  useQuickAddShortcut()

  return (
    <>
      {/* A blank new page opens straight into editing; a template opens ready to use. */}
      <PageTabs onPageAdded={(blank) => setEditing(blank)} />
      <HubToolbar editing={editing} onToggleEditing={() => setEditing((e) => !e)} />

      {editing && (
        <p role="status" className="-mt-4 mb-4 text-sm text-ink-soft">
          Arranging your page: add, move, and resize widgets. They're view-only until you click{' '}
          <strong>Done editing</strong>.
        </p>
      )}

      {(status === 'idle' || status === 'loading') && <p className="text-ink-soft">Loading…</p>}

      {status === 'ready' &&
        (rows.length === 0 && !editing ? (
          <p className="font-hand text-2xl text-ink-soft">
            This page is empty. Click "Edit layout" to add a row and some widgets.
          </p>
        ) : (
          <LayoutGrid
            // A fresh grid per page, so nothing mid-drag carries over to another page.
            key={pageId}
            rows={rows}
            editing={editing}
            onCommit={(label, next) => void commit(label, next)}
            onDuplicate={(id) => useLayoutStore.getState().duplicateWidget(id)}
          />
        ))}

      {status === 'ready' && editing && (
        <button
          type="button"
          onClick={() => void commit('add row', addRow(rows))}
          className="mt-6 w-full rounded-sm border-2 border-dashed border-ink/30 py-3 font-hand text-2xl text-ink-soft hover:bg-card hover:text-ink"
        >
          + Add row
        </button>
      )}
    </>
  )
}

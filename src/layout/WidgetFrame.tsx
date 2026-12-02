import { useSortable } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { Suspense } from 'react'
import type { WidgetInstance } from '../storage/pages'
import { getWidgetDefinition, widgetTitle } from '../widgets/registry'
import { DragHandle } from './DragHandle'
import type { DragData } from './editorTypes'
import { useLayoutStore } from './layoutStore'

interface WidgetFrameProps {
  widget: WidgetInstance
  editing: boolean
  onRemove: () => void
  onDuplicate: () => void
}

/** Renders one placed widget; in edit mode adds a strip with a drag handle and remove button. */
export function WidgetFrame({ widget, editing, onRemove, onDuplicate }: WidgetFrameProps) {
  const definition = getWidgetDefinition(widget.type)
  const title = widgetTitle(widget)
  // A renamed widget goes by its name ("School widget"); otherwise by its kind ("To-do list widget").
  const name = !definition
    ? 'Unknown widget'
    : title === definition.defaultTitle
      ? definition.label
      : title
  const setWidgetConfig = useLayoutStore((s) => s.setWidgetConfig)
  const addWidgetAfter = useLayoutStore((s) => s.addWidgetAfter)
  const data: DragData = { type: 'widget', label: `${name} widget` }
  const {
    attributes,
    listeners,
    setNodeRef,
    setActivatorNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: widget.id, data, disabled: !editing })
  const Component = definition?.Component

  return (
    <div
      ref={setNodeRef}
      // Translate, not Transform: widgets differ in height, and a scale would squash them.
      style={{ transform: CSS.Translate.toString(transform), transition }}
      // The original stays behind as a faded placeholder; the drag overlay follows the pointer.
      // @container: widgets size themselves by this box's width (their column),
      // not the window's, so a widget in a narrow column gets its compact layout.
      className={`@container min-w-0 ${isDragging ? 'opacity-40' : ''}`}
    >
      {editing && (
        <div className="mb-1 flex items-center gap-1 rounded-sm bg-butter/70 px-1 text-sm">
          <DragHandle
            ref={setActivatorNodeRef}
            label={`Move ${name} widget`}
            {...attributes}
            {...listeners}
          />
          <span className="flex-1 truncate">{name}</span>
          <button
            type="button"
            onClick={onDuplicate}
            aria-label={`Duplicate ${name} widget`}
            title="Duplicate"
            className="grid size-7 place-items-center rounded-full text-ink-soft hover:bg-card hover:text-ink"
          >
            <svg aria-hidden viewBox="0 0 16 16" className="size-3.5">
              <rect
                x="5"
                y="5"
                width="8.5"
                height="8.5"
                rx="1.5"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.5"
              />
              <path
                d="M10.5 3V2.5A1 1 0 0 0 9.5 1.5h-7a1 1 0 0 0-1 1v7a1 1 0 0 0 1 1H3"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.5"
              />
            </svg>
          </button>
          <button
            type="button"
            onClick={onRemove}
            aria-label={`Remove ${name} widget`}
            className="grid size-7 place-items-center rounded-full text-lg leading-none text-ink-soft hover:bg-rose hover:text-ink"
          >
            ×
          </button>
        </div>
      )}
      {/*
        While arranging, a widget is view-only: `inert` makes everything inside
        unclickable, unfocusable, and skipped by screen readers, so you can't add
        a task or type a note by accident. The strip above (handle, ×) stays live.
      */}
      <div
        inert={editing}
        data-testid="widget-content"
        className={editing ? 'pointer-events-none opacity-85 select-none' : undefined}
      >
        {Component ? (
          <Suspense fallback={<p className="widget-card rounded-sm p-5 text-ink-soft">Loading…</p>}>
            <Component
              widget={widget}
              onConfigChange={(label, config) => void setWidgetConfig(widget.id, label, config)}
              onAddBelow={(added, label) => void addWidgetAfter(widget.id, added, label)}
            />
          </Suspense>
        ) : (
          // A layout saved by a newer version (or a removed widget type) still renders.
          <p className="rounded-sm border border-dashed border-ink/30 bg-card p-4 text-sm text-ink-soft">
            This widget ("{widget.type}") isn't available in this version.
          </p>
        )}
      </div>
    </div>
  )
}

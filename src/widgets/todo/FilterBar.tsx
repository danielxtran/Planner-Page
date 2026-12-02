import { useId, useState, type ReactNode } from 'react'
import type { Category } from '../../storage/categories'
import type { Tag } from '../../storage/tags'
import { PRIORITIES, type Task } from '../../storage/tasks'
import { PASTEL_BG } from '../../theme/pastels'
import { PRIORITY_META } from './priority'
import { controlClass } from './styles'
import {
  countActiveFilters,
  DEFAULT_FILTER,
  type DueFilter,
  type SortKey,
  type StatusFilter,
  type TaskFilter,
} from './taskFilter'

const STATUS_OPTIONS: [StatusFilter, string][] = [
  ['all', 'All'],
  ['open', 'To do'],
  ['done', 'Done'],
]

const DUE_OPTIONS: [DueFilter, string][] = [
  ['any', 'Any'],
  ['overdue', 'Overdue'],
  ['today', 'Today'],
  ['next7', 'Next 7 days'],
  ['none', 'No date'],
]

interface FilterBarProps {
  filter: TaskFilter
  onChange: (filter: TaskFilter) => void
  categories: Category[]
  tags: Tag[]
  /** All tasks, to count how many use each tag. */
  tasks: Task[]
  onDeleteTag: (tag: Tag) => void
  /** Copies the current filter into a new widget. Offered only while something is filtered. */
  onSaveAsWidget?: () => void
}

/** Sort menu plus a collapsible panel of filter chips. Collapsed by default to keep things calm. */
export function FilterBar(props: FilterBarProps) {
  const { filter, onChange, categories, tags, tasks, onDeleteTag, onSaveAsWidget } = props
  const [open, setOpen] = useState(false)
  const panelId = useId()
  const active = countActiveFilters(filter)
  const set = (changes: Partial<TaskFilter>) => onChange({ ...filter, ...changes })

  return (
    <div className="mt-3 text-sm">
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          aria-expanded={open}
          aria-controls={panelId}
          onClick={() => setOpen((o) => !o)}
          className={`${controlClass} ${active > 0 ? 'bg-lavender' : ''}`}
        >
          Filters{active > 0 && ` · ${active}`} <span aria-hidden>{open ? '▴' : '▾'}</span>
        </button>
        <label className="flex items-center gap-1.5 text-ink-soft">
          Sort
          <select
            value={filter.sort}
            onChange={(e) => set({ sort: e.target.value as SortKey })}
            className={controlClass}
          >
            <option value="created">Date added</option>
            <option value="due">Due date</option>
            <option value="priority">Priority</option>
          </select>
        </label>
        {active > 0 && (
          <button
            type="button"
            onClick={() => onChange({ ...DEFAULT_FILTER, sort: filter.sort })}
            className="rounded-full px-2 py-1 text-ink-soft underline decoration-dashed underline-offset-4 hover:text-ink"
          >
            Clear filters
          </button>
        )}
        {active > 0 && onSaveAsWidget && (
          <button
            type="button"
            onClick={onSaveAsWidget}
            title="Keep this filter as its own widget, right below this one"
            className="rounded-full border border-ink/25 bg-butter px-2.5 py-1 hover:bg-butter/70"
          >
            + Save as widget
          </button>
        )}
      </div>

      {open && (
        <div
          id={panelId}
          className="mt-2 space-y-2.5 rounded-sm border border-dashed border-ink/20 bg-paper p-3"
        >
          <FilterGroup label="Show">
            {STATUS_OPTIONS.map(([value, label]) => (
              <Chip
                key={value}
                pressed={filter.status === value}
                onClick={() => set({ status: value })}
              >
                {label}
              </Chip>
            ))}
          </FilterGroup>
          <FilterGroup label="Priority">
            {PRIORITIES.map((p) => (
              <Chip
                key={p}
                pressed={filter.priorities.includes(p)}
                color={PRIORITY_META[p].badge}
                onClick={() => set({ priorities: toggleIn(filter.priorities, p) })}
              >
                {PRIORITY_META[p].label}
              </Chip>
            ))}
          </FilterGroup>
          <FilterGroup label="Due">
            {DUE_OPTIONS.map(([value, label]) => (
              <Chip key={value} pressed={filter.due === value} onClick={() => set({ due: value })}>
                {label}
              </Chip>
            ))}
          </FilterGroup>
          <FilterGroup label="Category">
            {categories.map((c) => (
              <Chip
                key={c.id}
                pressed={filter.categoryIds.includes(c.id)}
                color={PASTEL_BG[c.color]}
                onClick={() => set({ categoryIds: toggleIn(filter.categoryIds, c.id) })}
              >
                {c.name}
              </Chip>
            ))}
            <Chip
              pressed={filter.categoryIds.includes(null)}
              onClick={() => set({ categoryIds: toggleIn(filter.categoryIds, null) })}
            >
              No category
            </Chip>
          </FilterGroup>
          {tags.length > 0 && (
            <FilterGroup label="Tags">
              {tags.map((t) => (
                <Chip
                  key={t.id}
                  pressed={filter.tagIds.includes(t.id)}
                  color={PASTEL_BG[t.color]}
                  onClick={() => set({ tagIds: toggleIn(filter.tagIds, t.id) })}
                >
                  #{t.name}
                </Chip>
              ))}
              <TagManager tags={tags} tasks={tasks} onDelete={onDeleteTag} />
            </FilterGroup>
          )}
        </div>
      )}
    </div>
  )
}

/**
 * A short list of every tag with how many tasks use it. Unused tags are
 * flagged, so the list stays tidy instead of piling up one-off tags.
 */
function TagManager({
  tags,
  tasks,
  onDelete,
}: {
  tags: Tag[]
  tasks: Task[]
  onDelete: (tag: Tag) => void
}) {
  const [open, setOpen] = useState(false)
  const listId = useId()
  const uses = new Map<string, number>()
  for (const task of tasks) for (const id of task.tagIds) uses.set(id, (uses.get(id) ?? 0) + 1)
  const unused = tags.filter((t) => !uses.get(t.id)).length

  return (
    <span className="w-full">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={listId}
        onClick={() => setOpen((o) => !o)}
        className="text-ink-soft underline decoration-dashed underline-offset-4 hover:text-ink"
      >
        Manage tags{unused > 0 && ` (${unused} unused)`}
      </button>
      {open && (
        <ul id={listId} className="mt-1 space-y-0.5">
          {tags.map((tag) => {
            const count = uses.get(tag.id) ?? 0
            return (
              <li key={tag.id} className="flex items-center gap-2">
                <span className={`rounded-full px-2 ${PASTEL_BG[tag.color]}`}>#{tag.name}</span>
                <span className="text-ink-soft">
                  {count === 0 ? (
                    <span className="rounded-full border border-dashed border-ink/40 px-1.5">
                      unused
                    </span>
                  ) : (
                    `${count} ${count === 1 ? 'task' : 'tasks'}`
                  )}
                </span>
                <button
                  type="button"
                  onClick={() => onDelete(tag)}
                  aria-label={`Delete tag ${tag.name}`}
                  className="ml-auto grid size-6 place-items-center rounded-full text-ink-soft hover:bg-rose hover:text-ink"
                >
                  ×
                </button>
              </li>
            )
          })}
        </ul>
      )}
    </span>
  )
}

function FilterGroup({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap items-center gap-1.5">
      {/* Own line in a narrow widget; a label column once it is wider than 18rem. */}
      <span aria-hidden className="w-full shrink-0 text-ink-soft @2xs:w-16">
        {label}
      </span>
      {children}
    </div>
  )
}

interface ChipProps {
  pressed: boolean
  onClick: () => void
  /** Background when pressed; a full Tailwind class like 'bg-mint'. */
  color?: string
  children: ReactNode
}

/** A toggle button. The ✓ means "on" is shown by more than color alone. */
function Chip({ pressed, onClick, color = 'bg-lavender', children }: ChipProps) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      onClick={onClick}
      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 ${pressed ? `${color} border-ink/60` : 'border-dashed border-ink/30 hover:bg-card'}`}
    >
      {pressed && <span aria-hidden>✓</span>}
      {children}
    </button>
  )
}

function toggleIn<T>(list: T[], item: T): T[] {
  return list.includes(item) ? list.filter((x) => x !== item) : [...list, item]
}

import { useId, useRef, useState, type KeyboardEvent } from 'react'
import { sameName } from '../../storage/categories'
import type { Tag } from '../../storage/tags'
import { PASTEL_BG } from '../../theme/pastels'
import { controlClass } from './styles'

interface TagPickerProps {
  value: string[]
  tags: Tag[]
  onChange: (tagIds: string[]) => void
  /** Resolves to the new (or existing same-named) tag, or undefined on failure. */
  onCreate: (name: string) => Promise<Tag | undefined>
}

/**
 * The chosen tags as removable chips, plus a box to add one: type an existing
 * tag's name (the browser suggests them) or a new one, then Enter.
 */
export function TagPicker({ value, tags, onChange, onCreate }: TagPickerProps) {
  const [name, setName] = useState('')
  const inputRef = useRef<HTMLInputElement>(null)
  const listId = useId()
  const byId = new Map(tags.map((t) => [t.id, t]))
  const chosen = value.map((id) => byId.get(id)).filter((t): t is Tag => t !== undefined)

  async function add() {
    const typed = name.trim().replace(/^#+/, '')
    if (!typed) return
    const tag = tags.find((t) => sameName(t.name, typed)) ?? (await onCreate(typed))
    if (!tag) return
    if (!value.includes(tag.id)) onChange([...value, tag.id])
    setName('')
  }

  function handleKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    // Enter adds the tag. Stop it (and Escape) from reaching the surrounding
    // form, where they would add the task or cancel the whole edit.
    if (e.key === 'Enter') {
      e.preventDefault()
      e.stopPropagation()
      void add()
    } else if (e.key === 'Escape' && name) {
      e.preventDefault()
      e.stopPropagation()
      setName('')
    } else if (e.key === 'Backspace' && !name && chosen.length > 0) {
      // Backspace in an empty box takes off the last tag, like in most tag inputs.
      onChange(value.slice(0, -1))
    }
  }

  return (
    <span className="inline-flex flex-wrap items-center gap-1">
      {chosen.map((tag) => (
        <span
          key={tag.id}
          className={`inline-flex items-center rounded-full pl-2 text-sm ${PASTEL_BG[tag.color]}`}
        >
          #{tag.name}
          <button
            type="button"
            aria-label={`Remove tag ${tag.name}`}
            onClick={() => {
              // Focus moves to the box before the chip disappears, so it isn't lost.
              inputRef.current?.focus()
              onChange(value.filter((id) => id !== tag.id))
            }}
            className="grid size-6 place-items-center rounded-full text-ink-soft hover:text-ink"
          >
            ×
          </button>
        </span>
      ))}
      <input
        ref={inputRef}
        type="text"
        value={name}
        onChange={(e) => setName(e.target.value)}
        onKeyDown={handleKeyDown}
        aria-label="Add a tag"
        list={listId}
        placeholder="#tag"
        className={`${controlClass} w-24`}
      />
      <datalist id={listId}>
        {tags
          .filter((t) => !value.includes(t.id))
          .map((t) => (
            <option key={t.id} value={t.name} />
          ))}
      </datalist>
    </span>
  )
}

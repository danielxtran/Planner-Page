import { useRef, useState, type PointerEvent } from 'react'
import { ChoiceButton, OptionRow } from '../StylePanel'
import { CroppedPhoto } from './CroppedPhoto'
import type { Picture } from './photoData'
import { ASPECTS, DEFAULT_CROP, MAX_ZOOM, type Crop } from './imageConfig'

interface CropEditorProps {
  picture: Picture | null
  crop: Crop
  alt: string
  onSave: (crop: Crop) => void
  onCancel: () => void
}

const clamp = (n: number) => Math.min(100, Math.max(0, n))

/**
 * Crop one photo: pick a shape, zoom, and drag the photo (or use the sliders)
 * to choose what shows. Changes preview live and are saved together with
 * "Save crop", so a whole crop is one undo step, not one per slider nudge.
 */
export function CropEditor({ picture, crop, alt, onSave, onCancel }: CropEditorProps) {
  const [draft, setDraft] = useState<Crop>(crop)
  const drag = useRef<{ x: number; y: number; crop: Crop; width: number; height: number } | null>(
    null,
  )
  const set = (changes: Partial<Crop>) => setDraft((d) => ({ ...d, ...changes }))

  function handlePointerDown(e: PointerEvent<HTMLDivElement>) {
    const box = e.currentTarget.getBoundingClientRect()
    e.currentTarget.setPointerCapture(e.pointerId)
    drag.current = { x: e.clientX, y: e.clientY, crop: draft, width: box.width, height: box.height }
  }

  function handlePointerMove(e: PointerEvent<HTMLDivElement>) {
    const start = drag.current
    if (!start) return
    // Dragging the photo right reveals more of its left side, so the focus point moves left.
    // Dividing by zoom keeps the photo moving with the pointer when zoomed in.
    const dx = (((e.clientX - start.x) / start.width) * 100) / start.crop.zoom
    const dy = (((e.clientY - start.y) / start.height) * 100) / start.crop.zoom
    set({ x: clamp(start.crop.x - dx), y: clamp(start.crop.y - dy) })
  }

  return (
    <div className="space-y-2">
      <OptionRow label="Shape">
        {ASPECTS.map((a) => (
          <ChoiceButton
            key={a.id}
            pressed={draft.aspect === a.id}
            onClick={() => set({ aspect: a.id })}
          >
            {a.label}
          </ChoiceButton>
        ))}
      </OptionRow>

      <div
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={() => (drag.current = null)}
        onPointerCancel={() => (drag.current = null)}
        // touch-none: on phones, dragging moves the photo instead of scrolling the page.
        className="mx-auto max-w-64 cursor-grab touch-none rounded-sm outline-2 outline-ink/30 outline-dashed active:cursor-grabbing"
        aria-hidden
      >
        <CroppedPhoto picture={picture} crop={draft} alt={alt} />
      </div>
      <p className="text-center text-xs text-ink-soft">
        Drag the photo to move it, or use the sliders.
      </p>

      <Slider
        label="Zoom"
        min={1}
        max={MAX_ZOOM}
        step={0.05}
        value={draft.zoom}
        onChange={(zoom) => set({ zoom })}
      />
      <Slider
        label="Left / right"
        min={0}
        max={100}
        step={1}
        value={draft.x}
        onChange={(x) => set({ x })}
      />
      <Slider
        label="Up / down"
        min={0}
        max={100}
        step={1}
        value={draft.y}
        onChange={(y) => set({ y })}
      />

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => onSave(draft)}
          className="rounded-full bg-mint px-3 py-1 hover:bg-mint/70"
        >
          Save crop
        </button>
        <button
          type="button"
          onClick={() => setDraft(DEFAULT_CROP)}
          className="rounded-full px-3 py-1 text-ink-soft hover:bg-paper hover:text-ink"
        >
          Reset
        </button>
        <button
          type="button"
          onClick={onCancel}
          className="rounded-full px-3 py-1 text-ink-soft hover:bg-paper hover:text-ink"
        >
          Cancel
        </button>
      </div>
    </div>
  )
}

function Slider(props: {
  label: string
  min: number
  max: number
  step: number
  value: number
  onChange: (value: number) => void
}) {
  return (
    <label className="flex items-center gap-2">
      <span className="w-24 shrink-0 text-ink-soft">{props.label}</span>
      <input
        type="range"
        min={props.min}
        max={props.max}
        step={props.step}
        value={props.value}
        onChange={(e) => props.onChange(Number(e.target.value))}
        className="min-w-0 flex-1 accent-(--color-ink-soft)"
      />
    </label>
  )
}

import {
  useState,
  type ClipboardEvent,
  type DragEvent,
  type KeyboardEvent,
  type ReactNode,
} from 'react'
import { messageOf } from '../../state/errorStore'
import { addImage, IMAGE_TYPES } from '../../storage/images'
import { GrowingText } from '../GrowingText'
import { widgetTitle, type WidgetProps } from '../registry'
import { ChoiceButton, OptionRow, StylePanel } from '../StylePanel'
import { CroppedPhoto } from './CroppedPhoto'
import { useImageUrl } from './photoData'
import { CropEditor } from './CropEditor'
import {
  DEFAULT_CROP,
  FRAMES,
  MAX_PHOTOS,
  readImageConfig,
  SIZES,
  type FrameId,
  type ImageConfig,
  type Photo,
} from './imageConfig'
import { prepareImage } from './prepareImage'

const ACCEPT = IMAGE_TYPES.join(',')

/**
 * Pictures from your computer: one, or a stack you click to flip through.
 * Each photo has its own caption, description, and crop; the widget has a
 * frame (rounded, taped, polaroid) and a size.
 */
export function ImageWidget({ widget, onConfigChange }: WidgetProps) {
  const config = readImageConfig(widget.config)
  const { photos } = config
  const name = widgetTitle(widget)
  // Which photo is on top. Just viewing, so it isn't saved or undoable.
  const [index, setIndex] = useState(0)
  const current = photos.length > 0 ? photos[index % photos.length] : null
  const shown = current ? index % photos.length : 0
  const picture = useImageUrl(current?.imageId ?? null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [editing, setEditing] = useState(false)
  const [cropping, setCropping] = useState(false)
  const [dragOver, setDragOver] = useState(false)
  const [flipping, setFlipping] = useState(false)

  function save(label: string, changes: Partial<ImageConfig>) {
    // Write the current shape only; drop the single-photo keys older versions used.
    const base: Record<string, unknown> = { ...widget.config }
    delete base.imageId
    delete base.alt
    delete base.caption
    onConfigChange(label, { ...base, ...config, ...changes })
  }

  function savePhoto(label: string, changes: Partial<Photo>) {
    save(label, { photos: photos.map((p, i) => (i === shown ? { ...p, ...changes } : p)) })
  }

  /** Adds pictures to the end of the stack (or replaces the one on top). */
  async function addFiles(files: File[], replace = false) {
    if (files.length === 0 || busy) return
    setBusy(true)
    setError(null)
    try {
      const room = replace ? 1 : MAX_PHOTOS - photos.length
      if (room <= 0) throw new Error(`A widget holds up to ${MAX_PHOTOS} photos`)
      const added: Photo[] = []
      for (const file of files.slice(0, room)) {
        // A new image record each time (never overwritten), so undo can bring back the old one.
        const stored = await addImage(await prepareImage(file))
        added.push({ imageId: stored.id, alt: '', caption: '', crop: DEFAULT_CROP })
      }
      if (replace && current) {
        savePhoto('replace photo', { imageId: added[0].imageId, crop: DEFAULT_CROP })
      } else {
        save(added.length > 1 ? 'add photos' : 'add photo', { photos: [...photos, ...added] })
        // Show the first new photo.
        setIndex(photos.length)
      }
    } catch (e) {
      setError(messageOf(e))
    } finally {
      setBusy(false)
    }
  }

  function removeCurrent() {
    save('remove photo', { photos: photos.filter((_, i) => i !== shown) })
    setIndex(Math.max(0, shown - 1))
    setCropping(false)
  }

  function flip(step: number) {
    if (photos.length < 2) return
    setIndex((shown + step + photos.length) % photos.length)
    setFlipping(true)
  }

  function handleStackKeys(e: KeyboardEvent) {
    if (e.key === 'ArrowRight') {
      e.preventDefault()
      flip(1)
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault()
      flip(-1)
    }
  }

  // Dropping or pasting pictures adds them to the stack.
  const dropHandlers = {
    onDragOver: (e: DragEvent) => {
      if (!e.dataTransfer.types.includes('Files')) return
      e.preventDefault()
      setDragOver(true)
    },
    onDragLeave: () => setDragOver(false),
    onDrop: (e: DragEvent) => {
      if (!e.dataTransfer.files.length) return
      e.preventDefault()
      setDragOver(false)
      void addFiles([...e.dataTransfer.files])
    },
    onPaste: (e: ClipboardEvent) => {
      const files = [...e.clipboardData.files].filter((f) => f.type.startsWith('image/'))
      if (files.length === 0) return
      e.preventDefault()
      void addFiles(files)
    },
  }

  const status = busy ? (
    <p role="status" className="mt-2 text-sm text-ink-soft">
      Adding…
    </p>
  ) : error ? (
    <p role="alert" className="mt-2 rounded-sm bg-rose px-3 py-1.5 text-sm">
      {error}
    </p>
  ) : null

  if (!current) {
    return (
      <section aria-label={name}>
        <div
          {...dropHandlers}
          // Focusable so you can click it and paste an image with Ctrl+V.
          tabIndex={0}
          aria-label={`${name}: drop or paste images here`}
          className={`grid place-items-center gap-2 rounded-sm border-2 border-dashed px-4 py-8 text-center focus:border-ink/60 focus:outline-none ${dragOver ? 'border-ink/60 bg-lavender/40' : 'border-ink/25 bg-card/60'}`}
        >
          <span aria-hidden className="text-3xl">
            🖼️
          </span>
          <FileButton onFiles={(files) => void addFiles(files)} disabled={busy} multiple>
            Choose images
          </FileButton>
          <span className="text-sm text-ink-soft">
            or drop them here, or click here and paste. Several make a stack.
          </span>
        </div>
        {status}
      </section>
    )
  }

  const maxWidth = SIZES.find((s) => s.id === config.size)?.maxWidth ?? '100%'
  const stacked = photos.length > 1
  const photo = <CroppedPhoto picture={picture} crop={current.crop} alt={current.alt} />

  return (
    <section aria-label={name} className="group relative">
      <figure
        {...dropHandlers}
        className={`mx-auto ${dragOver ? 'outline-2 outline-ink/40 outline-dashed' : ''}`}
        style={{ maxWidth }}
      >
        <div className="relative">
          {/* The cards behind: a slightly shifted, tilted edge for each next photo (up to two). */}
          {stacked &&
            photos
              .slice(1, 3)
              .map((_, i) => (
                <span
                  key={i}
                  aria-hidden
                  className={`absolute inset-0 ${backCardClass(config.frame)} ${i === 0 ? 'translate-x-2 translate-y-1.5 rotate-3' : '-translate-x-2 translate-y-2.5 -rotate-3'}`}
                />
              ))}
          {stacked ? (
            <button
              type="button"
              onClick={() => flip(1)}
              onKeyDown={handleStackKeys}
              onAnimationEnd={() => setFlipping(false)}
              aria-label={`Next photo (showing ${shown + 1} of ${photos.length})`}
              aria-keyshortcuts="ArrowRight ArrowLeft"
              className={`relative block w-full cursor-pointer text-left focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ink ${flipping ? 'motion-safe:animate-pop' : ''}`}
            >
              <Framed frame={config.frame}>{photo}</Framed>
            </button>
          ) : (
            <div className="relative">
              <Framed frame={config.frame}>{photo}</Framed>
            </div>
          )}
          {/*
            Inside the photo's own top-right corner (not hanging above the widget),
            so it follows the photo at any size or frame and can't be clipped.
          */}
          <button
            type="button"
            aria-expanded={editing}
            aria-label={`Edit ${name}`}
            onClick={() => {
              setEditing((e) => !e)
              setCropping(false)
            }}
            className={`absolute top-2 right-2 z-20 rounded-full border border-ink/25 bg-card/95 px-2.5 py-0.5 text-xs shadow-sm hover:bg-butter ${editing ? '' : 'group-focus-within:opacity-100 pointer-fine:opacity-0 pointer-fine:group-hover:opacity-100'}`}
          >
            <span aria-hidden>🖼️ </span>Edit
          </button>
        </div>
        {/* An empty caption stays out of sight until hover or focus, except on a polaroid. */}
        <figcaption
          className={`relative mt-2 px-1 ${config.frame === 'polaroid' ? 'polaroid-caption' : ''} ${current.caption || config.frame === 'polaroid' ? '' : 'group-focus-within:opacity-100 pointer-fine:opacity-0 pointer-fine:group-hover:opacity-100'}`}
        >
          <GrowingText
            // Keyed by photo, so flipping shows that photo's caption, not a leftover draft.
            key={current.imageId}
            value={current.caption}
            onCommit={(caption) => savePhoto('edit caption', { caption })}
            label={`${name} caption`}
            placeholder="Add a caption"
            maxLength={200}
            style={{ fontFamily: 'var(--font-hand)', fontSize: '1.45rem', textAlign: 'center' }}
          />
        </figcaption>
        {stacked && (
          <p aria-hidden className="mt-1 text-center text-xs text-ink-soft">
            {shown + 1} / {photos.length} · click to flip
          </p>
        )}
      </figure>
      {status}

      {editing && (
        <StylePanel label={`Settings for ${name}`} onClose={() => setEditing(false)}>
          <OptionRow label="Frame">
            {FRAMES.map((f) => (
              <ChoiceButton
                key={f.id}
                pressed={config.frame === f.id}
                onClick={() => save('change frame', { frame: f.id })}
              >
                {f.label}
              </ChoiceButton>
            ))}
          </OptionRow>
          <OptionRow label="Size">
            {SIZES.map((s) => (
              <ChoiceButton
                key={s.id}
                pressed={config.size === s.id}
                onClick={() => save('resize photo', { size: s.id })}
              >
                {s.label}
              </ChoiceButton>
            ))}
          </OptionRow>

          <div className="space-y-2 rounded-sm border border-dashed border-ink/20 p-2">
            <div className="flex items-center justify-between gap-2">
              <p className="font-semibold">
                {stacked ? `Photo ${shown + 1} of ${photos.length}` : 'This photo'}
              </p>
              {stacked && (
                <span className="flex gap-1">
                  <button
                    type="button"
                    onClick={() => flip(-1)}
                    aria-label="Previous photo"
                    className="grid size-7 place-items-center rounded-full hover:bg-butter"
                  >
                    ‹
                  </button>
                  <button
                    type="button"
                    onClick={() => flip(1)}
                    aria-label="Next photo"
                    className="grid size-7 place-items-center rounded-full hover:bg-butter"
                  >
                    ›
                  </button>
                </span>
              )}
            </div>

            {cropping ? (
              <CropEditor
                key={current.imageId}
                picture={picture}
                crop={current.crop}
                alt={current.alt}
                onSave={(crop) => {
                  savePhoto('crop photo', { crop })
                  setCropping(false)
                }}
                onCancel={() => setCropping(false)}
              />
            ) : (
              <>
                <div className="space-y-1">
                  <p className="text-ink-soft">
                    Description <span className="text-xs">(read aloud by screen readers)</span>
                  </p>
                  <div className="rounded-sm border border-ink/25 bg-paper px-2 py-1">
                    <GrowingText
                      key={current.imageId}
                      value={current.alt}
                      onCommit={(alt) => savePhoto('edit description', { alt })}
                      label="Image description"
                      placeholder="e.g. My cat asleep on a pile of notebooks"
                      maxLength={300}
                      style={{}}
                    />
                  </div>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => setCropping(true)}
                    className="rounded-full border border-ink/30 bg-paper px-3 py-1 hover:bg-butter"
                  >
                    Crop
                  </button>
                  <FileButton onFiles={(files) => void addFiles(files, true)} disabled={busy}>
                    Replace
                  </FileButton>
                  <button
                    type="button"
                    onClick={removeCurrent}
                    className="rounded-full px-3 py-1 text-ink-soft hover:bg-rose hover:text-ink"
                  >
                    Remove this photo
                  </button>
                </div>
              </>
            )}
          </div>

          <FileButton onFiles={(files) => void addFiles(files)} disabled={busy} multiple>
            + Add photos to the stack
          </FileButton>
        </StylePanel>
      )}
    </section>
  )
}

/** The look of the cards peeking out behind a stack, matching the frame. */
function backCardClass(frame: FrameId) {
  return frame === 'polaroid'
    ? 'polaroid-frame'
    : frame === 'rounded'
      ? 'rounded-xl bg-card shadow-[2px_3px_0_rgb(61_53_80/0.12)]'
      : 'bg-card shadow-[2px_3px_0_rgb(61_53_80/0.12)]'
}

/** The frame around the picture. The looks are CSS classes in index.css. */
function Framed({ frame, children }: { frame: FrameId; children: ReactNode }) {
  if (frame === 'taped') {
    return (
      <div className="relative px-2 pt-2">
        <span aria-hidden className="washi tape-corner tape-corner-left" />
        <span aria-hidden className="washi tape-corner tape-corner-right" />
        <div className="overflow-hidden shadow-[2px_3px_0_rgb(61_53_80/0.12)]">{children}</div>
      </div>
    )
  }
  const frameClass: Record<Exclude<FrameId, 'taped'>, string> = {
    none: '',
    rounded: 'overflow-hidden rounded-xl shadow-[2px_3px_0_rgb(61_53_80/0.12)]',
    polaroid: 'polaroid-frame',
  }
  return <div className={frameClass[frame]}>{children}</div>
}

/** A button that opens the file picker. A real (hidden) file input keeps it keyboard-accessible. */
function FileButton({
  onFiles,
  disabled,
  multiple = false,
  children,
}: {
  onFiles: (files: File[]) => void
  disabled: boolean
  multiple?: boolean
  children: ReactNode
}) {
  return (
    <label
      className={`inline-block cursor-pointer rounded-full border border-ink/30 bg-butter px-3 py-1 text-sm focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-ink hover:bg-butter/70 ${disabled ? 'pointer-events-none opacity-60' : ''}`}
    >
      {children}
      <input
        type="file"
        accept={ACCEPT}
        multiple={multiple}
        disabled={disabled}
        className="sr-only"
        onChange={(e) => {
          onFiles([...(e.target.files ?? [])])
          // Clear it, so picking the same file again still counts as a change.
          e.target.value = ''
        }}
      />
    </label>
  )
}

import type { ReactNode } from 'react'
import type { PageWidth, Spacing, TextSize } from '../storage/settings'
import { PALETTE_OPTIONS } from '../theme/palettes'
import { ChoiceButton } from '../widgets/StylePanel'
import { useAppearanceStore } from './appearanceStore'
import { ThemePicker } from './ThemePicker'

const TEXT_SIZE_OPTIONS: { id: TextSize; label: string; sample: string }[] = [
  { id: 'sm', label: 'Small text', sample: '0.8rem' },
  { id: 'md', label: 'Normal text', sample: '0.95rem' },
  { id: 'lg', label: 'Large text', sample: '1.1rem' },
  { id: 'xl', label: 'Extra large text', sample: '1.25rem' },
]

const SPACING_OPTIONS: { id: Spacing; label: string }[] = [
  { id: 'compact', label: 'Compact' },
  { id: 'cozy', label: 'Cozy' },
  { id: 'roomy', label: 'Roomy' },
]

const WIDTH_OPTIONS: { id: PageWidth; label: string; hint: string }[] = [
  { id: 'cozy', label: 'Cozy', hint: 'a centered column' },
  { id: 'wide', label: 'Wide', hint: 'fills the window' },
]

/**
 * The hub's look in one small panel: text size, page width, and colors for
 * the whole hub, plus the paper style of the open page. Every choice shows
 * right away, saves, and can be undone.
 */
export function CustomizePanel({ onClose }: { onClose: () => void }) {
  const { textSize, pageWidth, palette, spacing, update } = useAppearanceStore()

  return (
    <div
      role="group"
      aria-label="Customize"
      onKeyDown={(e) => e.key === 'Escape' && onClose()}
      className="space-y-3 rounded-sm border border-dashed border-ink/25 bg-card p-3 text-sm"
    >
      <Section label="Text size">
        {TEXT_SIZE_OPTIONS.map((o) => (
          <ChoiceButton
            key={o.id}
            pressed={textSize === o.id}
            onClick={() => void update({ textSize: o.id })}
            label={o.label}
          >
            {/* The sample is a fixed size, so the buttons don't jump as text grows. */}
            <span aria-hidden style={{ fontSize: o.sample }} className="font-semibold">
              Aa
            </span>
          </ChoiceButton>
        ))}
      </Section>

      <Section label="Spacing">
        {SPACING_OPTIONS.map((o) => (
          <ChoiceButton
            key={o.id}
            pressed={spacing === o.id}
            onClick={() => void update({ spacing: o.id })}
          >
            {o.label}
          </ChoiceButton>
        ))}
      </Section>

      <Section label="Page width">
        {WIDTH_OPTIONS.map((o) => (
          <ChoiceButton
            key={o.id}
            pressed={pageWidth === o.id}
            onClick={() => void update({ pageWidth: o.id })}
          >
            {o.label} <span className="text-ink-soft">({o.hint})</span>
          </ChoiceButton>
        ))}
      </Section>

      <Section label="Colors">
        {PALETTE_OPTIONS.map((o) => (
          <ChoiceButton
            key={o.id}
            pressed={palette === o.id}
            onClick={() => void update({ palette: o.id })}
          >
            <PaletteSwatch preview={o.preview} />
            {o.label}
          </ChoiceButton>
        ))}
      </Section>

      <Section label="Paper for this page">
        <ThemePicker />
      </Section>

      <div className="flex justify-end">
        <button type="button" onClick={onClose} className="rounded-full px-3 py-1 hover:bg-paper">
          Close
        </button>
      </div>
    </div>
  )
}

function Section({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div role="group" aria-label={label} className="space-y-1">
      <p aria-hidden className="text-ink-soft">
        {label}
      </p>
      <div className="flex flex-wrap items-center gap-1.5">{children}</div>
    </div>
  )
}

/** A little card of the palette's own colors: its paper, three pastels, and an ink dot. */
function PaletteSwatch({ preview }: { preview: [string, string, string, string, string] | null }) {
  if (!preview) {
    return (
      <span
        aria-hidden
        className="inline-flex h-4 w-9 items-center justify-center rounded-sm border border-ink/30 bg-paper text-[0.6rem]"
      >
        auto
      </span>
    )
  }
  const [paper, ...rest] = preview
  return (
    <span
      aria-hidden
      className="inline-flex h-4 items-center gap-0.5 rounded-sm border border-ink/30 px-0.5"
      style={{ backgroundColor: paper }}
    >
      {rest.map((color, i) => (
        <span key={i} className="size-2.5 rounded-full" style={{ backgroundColor: color }} />
      ))}
    </span>
  )
}

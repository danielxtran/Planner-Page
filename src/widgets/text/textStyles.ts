/**
 * Everything a text block can look like, as plain data. The widget's config
 * stores only the ids ('serif', 'berry'), so renaming a label or tweaking a
 * color here restyles every saved block without touching saved data.
 */

export const VARIANTS = [
  { id: 'text', label: 'Text' },
  { id: 'quote', label: 'Quote' },
  { id: 'callout', label: 'Callout' },
  { id: 'label', label: 'Cut-out label' },
  { id: 'sticky', label: 'Note card' },
] as const

/**
 * Fonts loaded from Google Fonts in index.html (sans is the system font).
 * `scale` evens out sizes: Caveat is drawn much smaller than other fonts at the same px.
 */
export const FONTS = [
  { id: 'hand', label: 'Handwritten', family: "'Caveat', cursive", scale: 1.35 },
  { id: 'marker', label: 'Marker', family: "'Patrick Hand', 'Comic Sans MS', cursive", scale: 1.1 },
  { id: 'serif', label: 'Serif', family: "'Lora', Georgia, serif", scale: 1 },
  {
    id: 'typewriter',
    label: 'Typewriter',
    family: "'Special Elite', 'Courier New', monospace",
    scale: 1,
  },
  { id: 'sans', label: 'Plain', family: 'system-ui, sans-serif', scale: 1 },
] as const

/** Base font sizes in rem, before the font's scale. */
export const SIZES = [
  { id: 'sm', label: 'S', rem: 0.95 },
  { id: 'md', label: 'M', rem: 1.15 },
  { id: 'lg', label: 'L', rem: 1.5 },
  { id: 'xl', label: 'XL', rem: 2.1 },
] as const

/**
 * Text colors. `ink` follows the theme; the rest are CSS variables (--text-plum…)
 * defined in theme.css, dark on light palettes and light on Night, each at 4.5:1
 * or better on every background. textStyles.test.ts checks every palette.
 */
export const TEXT_COLORS = [
  { id: 'ink', label: 'Ink', css: 'var(--color-ink)', variable: null },
  { id: 'plum', label: 'Plum', css: 'var(--text-plum)', variable: 'plum' },
  { id: 'berry', label: 'Berry', css: 'var(--text-berry)', variable: 'berry' },
  { id: 'forest', label: 'Forest', css: 'var(--text-forest)', variable: 'forest' },
  { id: 'ocean', label: 'Ocean', css: 'var(--text-ocean)', variable: 'ocean' },
  { id: 'rust', label: 'Rust', css: 'var(--text-rust)', variable: 'rust' },
] as const

/** Backgrounds are theme colors, so they shift with the theme. 'none' shows the paper. */
export const BACKGROUNDS = [
  { id: 'none', label: 'None' },
  { id: 'card', label: 'White' },
  { id: 'butter', label: 'Butter' },
  { id: 'peach', label: 'Peach' },
  { id: 'rose', label: 'Rose' },
  { id: 'lavender', label: 'Lavender' },
  { id: 'sky', label: 'Sky' },
  { id: 'mint', label: 'Mint' },
] as const

export const ALIGNS = [
  { id: 'left', label: 'Left' },
  { id: 'center', label: 'Center' },
  { id: 'right', label: 'Right' },
] as const

export type VariantId = (typeof VARIANTS)[number]['id']
export type FontId = (typeof FONTS)[number]['id']
export type SizeId = (typeof SIZES)[number]['id']
export type TextColorId = (typeof TEXT_COLORS)[number]['id']
export type BackgroundId = (typeof BACKGROUNDS)[number]['id']
export type AlignId = (typeof ALIGNS)[number]['id']

export function backgroundCss(id: BackgroundId): string | undefined {
  return id === 'none' ? undefined : `var(--color-${id})`
}

export function fontSizeCss(font: FontId, size: SizeId): string {
  const scale = FONTS.find((f) => f.id === font)?.scale ?? 1
  const rem = SIZES.find((s) => s.id === size)?.rem ?? 1.15
  return `${Math.round(rem * scale * 100) / 100}rem`
}

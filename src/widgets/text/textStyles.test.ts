import { describe, expect, it } from 'vitest'
// `?raw` gives the file's text, so this test checks the colors actually shipped.
import themeCss from '../../theme/theme.css?raw'
import { PALETTE_OPTIONS } from '../../theme/palettes'
import { BACKGROUNDS, fontSizeCss, TEXT_COLORS } from './textStyles'

/**
 * Color variables from one block of CSS: `--color-paper` as "paper", and the
 * text-block accents (`--text-plum`) as "text-plum".
 */
function colorsIn(css: string): Record<string, string> {
  return Object.fromEntries(
    [...css.matchAll(/--(color|text)-([a-z-]+):\s*(#[0-9a-f]{6})/gi)].map((m) => [
      m[1] === 'color' ? m[2] : `text-${m[2]}`,
      m[3],
    ]),
  )
}
const colorKeys = (colors: Record<string, string>) =>
  Object.keys(colors).filter((k) => !k.startsWith('text-'))

/** The colors set inside one `:root[...] { }` block of theme.css. */
function block(selector: string): Record<string, string> {
  const start = themeCss.indexOf(selector)
  return start < 0 ? {} : colorsIn(themeCss.slice(start, themeCss.indexOf('}', start)))
}

// Everything before the first `:root[data-…]` block is the defaults: the
// @theme colors and the plain :root block with the text accents.
const defaultTheme = colorsIn(themeCss.slice(0, themeCss.indexOf(':root[data-')))
const paletteIds = PALETTE_OPTIONS.map((o) => o.id).filter((id) => id !== 'theme')
const themes: Record<string, Record<string, string>> = {
  'graph paper theme': defaultTheme,
  'bullet journal theme': { ...defaultTheme, ...block(":root[data-theme='bujo']") },
  ...Object.fromEntries(
    paletteIds.map((id) => [
      `${id} palette`,
      { ...defaultTheme, ...block(`:root[data-palette='${id}']`) },
    ]),
  ),
}

// WCAG 2 relative luminance and contrast ratio.
function luminance(hex: string) {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const v = parseInt(hex.slice(i, i + 2), 16) / 255
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}
function contrast(a: string, b: string) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (hi + 0.05) / (lo + 0.05)
}

it('finds every theme and palette block in theme.css', () => {
  expect(colorKeys(block(":root[data-theme='bujo']"))).toHaveLength(11)
  for (const id of paletteIds) {
    // A palette sets all 11 colors, so it never mixes with the theme it's on top of.
    expect(colorKeys(block(`:root[data-palette='${id}']`)), id).toHaveLength(11)
  }
})

it("draws each palette's swatch in that palette's real colors", () => {
  for (const option of PALETTE_OPTIONS) {
    if (!option.preview) continue
    const colors = block(`:root[data-palette='${option.id}']`)
    const real = colorKeys(colors).map((k) => colors[k].toLowerCase())
    for (const hex of option.preview) expect(real, option.id).toContain(hex.toLowerCase())
    expect(option.preview[0]).toBe(colors.paper)
    expect(option.preview[4]).toBe(colors.ink)
  }
})

describe.each(Object.entries(themes))('text colors in the %s', (_name, colors) => {
  // 'none' means the text sits on the page paper.
  const backgrounds = BACKGROUNDS.map((b) => (b.id === 'none' ? 'paper' : b.id))

  it('reads the theme colors it needs', () => {
    for (const name of [...backgrounds, 'ink']) expect(colors[name]).toMatch(/^#/)
  })

  it('secondary text (ink-soft) has at least 4.5:1 contrast on every background', () => {
    for (const background of backgrounds) {
      expect(
        contrast(colors['ink-soft'], colors[background]),
        `on ${background}`,
      ).toBeGreaterThanOrEqual(4.5)
    }
  })

  it.each(TEXT_COLORS.map((c) => [c.label, c.variable]))(
    '%s has at least 4.5:1 contrast on every background',
    (_label, variable) => {
      const text = variable ? colors[`text-${variable}`] : colors.ink
      for (const background of backgrounds) {
        const ratio = contrast(text, colors[background])
        expect(ratio, `on ${background}`).toBeGreaterThanOrEqual(4.5)
      }
    },
  )
})

describe('fontSizeCss', () => {
  it('scales the handwritten font up so sizes look even', () => {
    expect(fontSizeCss('sans', 'md')).toBe('1.15rem')
    expect(fontSizeCss('hand', 'md')).toBe('1.55rem')
  })
})

import type { Palette } from '../storage/settings'

/**
 * Names and preview colors for Customize > Colors. The real colors are CSS
 * variables in theme.css; these copies only draw each swatch in its own colors
 * (whatever palette is active), and a test checks they match theme.css.
 */
export const PALETTE_OPTIONS: {
  id: Palette
  label: string
  /** paper, then three pastels, then ink. null: follows the page theme. */
  preview: [string, string, string, string, string] | null
}[] = [
  { id: 'theme', label: 'Match theme', preview: null },
  {
    id: 'pastel',
    label: 'Pastel',
    preview: ['#fdf8ee', '#ffd9c7', '#cdeedd', '#e3dbf7', '#3d3550'],
  },
  {
    id: 'warm',
    label: 'Warm cream',
    preview: ['#f7f1e3', '#f4d2bf', '#d5e6cf', '#f5e4a8', '#3a2f28'],
  },
  { id: 'sage', label: 'Sage', preview: ['#f3f6ee', '#cfe8d3', '#f3ecc0', '#d3e6e6', '#2f3a2f'] },
  { id: 'ocean', label: 'Ocean', preview: ['#f1f6fa', '#cbe3f5', '#cdebe5', '#dcdcf5', '#233447'] },
  { id: 'berry', label: 'Berry', preview: ['#fcf4f6', '#f7cddb', '#e8d9f3', '#fbd9cc', '#45283a'] },
  { id: 'night', label: 'Night', preview: ['#1d1b27', '#553a33', '#2c463c', '#3f3758', '#ece8f4'] },
]

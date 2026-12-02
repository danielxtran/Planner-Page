import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { APPEARANCE_CACHE_KEY } from './layout/appearanceStore'
import { THEME_CACHE_KEY } from './theme/themes'

try {
  const theme = localStorage.getItem(THEME_CACHE_KEY)
  if (theme) document.documentElement.dataset.theme = theme
  // Same for text size, page width, and palette (see useApplyAppearance).
  const appearance = JSON.parse(localStorage.getItem(APPEARANCE_CACHE_KEY) ?? '{}') as Record<
    string,
    string | undefined
  >
  const root = document.documentElement
  if (appearance.textSize) root.dataset.textSize = appearance.textSize
  if (appearance.pageWidth) root.dataset.pageWidth = appearance.pageWidth
  if (appearance.spacing) root.dataset.spacing = appearance.spacing
  if (appearance.palette && appearance.palette !== 'theme')
    root.dataset.palette = appearance.palette
} catch {
  // Storage blocked: the page starts with the defaults until the real settings load.
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)

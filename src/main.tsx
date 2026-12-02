import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { THEME_CACHE_KEY } from './theme/themes'

try {
  const theme = localStorage.getItem(THEME_CACHE_KEY)
  if (theme) document.documentElement.dataset.theme = theme
} catch {
  // Storage blocked: the page starts on graph paper until the real theme loads.
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)

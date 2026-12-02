import { useEffect } from 'react'
import { isEditable } from '../state/keyboard'

/**
 * Press N anywhere (when not typing) to jump to the first to-do quick-add box,
 * so capturing a thought takes one key, not a hunt for the right box.
 * The box is found by its data-quick-add attribute.
 */
export function useQuickAddShortcut() {
  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key.toLowerCase() !== 'n' || e.ctrlKey || e.metaKey || e.altKey || e.shiftKey) return
      if (isEditable(e.target)) return
      const box = document.querySelector<HTMLInputElement>('[data-quick-add]')
      if (!box) return
      // Stops the "n" from being typed into the box it just focused.
      e.preventDefault()
      box.focus()
      // Optional: very old browsers (and the test environment) don't have it.
      box.scrollIntoView?.({ block: 'nearest' })
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [])
}

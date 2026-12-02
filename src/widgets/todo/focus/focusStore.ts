import { create } from 'zustand'

/** Whether focus mode is open. A store, so the toolbar can open it and the app can draw it. */
export const useFocusStore = create<{ open: boolean; setOpen: (open: boolean) => void }>()(
  (set) => ({ open: false, setOpen: (open) => set({ open }) }),
)

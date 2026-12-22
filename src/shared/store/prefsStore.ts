import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { DEFAULT_PREFS, type UserPrefs } from '@/shared/types/prefs'

interface PrefsState extends UserPrefs {
  setPrefs: (patch: Partial<UserPrefs>) => void
  applyTheme: () => void
}

export const usePrefsStore = create<PrefsState>()(
  persist(
    (set, get) => ({
      ...DEFAULT_PREFS,
      setPrefs: (patch) => {
        set(patch)
        if (patch.theme) get().applyTheme()
      },
      applyTheme: () => {
        const theme = get().theme
        document.documentElement.dataset.theme = theme
      },
    }),
    {
      name: 'envault-prefs',
      onRehydrateStorage: () => (state) => {
        state?.applyTheme()
      },
    },
  ),
)

export type ThemeMode = 'light' | 'dark'

export interface UserPrefs {
  theme: ThemeMode
  autoLockMinutes: number
  defaultShareExpiry: '1h' | '1d' | '7d' | 'never'
  autofillEnabled: boolean
  autofillExceptions: string[]
  clipboardClearSeconds: number
}

export const DEFAULT_PREFS: UserPrefs = {
  theme: 'light',
  /** Stay unlocked for 24 hours by default */
  autoLockMinutes: 24 * 60,
  defaultShareExpiry: '1d',
  autofillEnabled: true,
  autofillExceptions: [],
  clipboardClearSeconds: 30,
}

import { useEffect, useRef, useState } from 'react'
import { AppShell } from '@/shared/components/AppShell'
import { CommandPalette } from '@/shared/components/CommandPalette'
import { useAuthStore } from '@/shared/store/authStore'
import { useNavStore } from '@/shared/store/navStore'
import { usePrefsStore } from '@/shared/store/prefsStore'
import { useVaultDataStore } from '@/shared/store/vaultDataStore'
import { useVaultStore } from '@/shared/store/vaultStore'
import { BottomNav } from './shell/BottomNav'
import { DashboardScreen } from './screens/DashboardScreen'
import { ForgotPasswordScreen } from './screens/ForgotPasswordScreen'
import { LoginScreen } from './screens/LoginScreen'
import { RecoverMasterPasswordScreen } from './screens/RecoverMasterPasswordScreen'
import { RecoveryKitScreen } from './screens/RecoveryKitScreen'
import { RegisterScreen } from './screens/RegisterScreen'
import { SetMasterPasswordScreen } from './screens/SetMasterPasswordScreen'
import { UnlockScreen } from './screens/UnlockScreen'
import { VerifyEmailScreen } from './screens/VerifyEmailScreen'
import { WelcomeScreen } from './screens/WelcomeScreen'
import { PasswordsScreen } from './screens/passwords/PasswordsScreen'
import { PasswordFormScreen } from './screens/passwords/PasswordFormScreen'
import { PasswordDetailScreen } from './screens/passwords/PasswordDetailScreen'
import { ProjectsScreen } from './screens/projects/ProjectsScreen'
import { ProjectDetailScreen } from './screens/projects/ProjectDetailScreen'
import { EnvViewerScreen } from './screens/projects/EnvViewerScreen'
import { NotesScreen } from './screens/notes/NotesScreen'
import { NoteFormScreen } from './screens/notes/NoteFormScreen'
import { NoteDetailScreen } from './screens/notes/NoteDetailScreen'
import { SharesScreen } from './screens/shares/SharesScreen'
import { SettingsScreen } from './screens/settings/SettingsScreen'

const TITLES: Record<string, string> = {
  welcome: 'Welcome',
  register: 'Register',
  'verify-email': 'Verify email',
  login: 'Login',
  'forgot-password': 'Forgot password',
  'set-master': 'Master password',
  'recovery-kit': 'Recovery kit',
  'recover-master': 'Recover master password',
  unlock: 'Unlock',
  dashboard: 'Home',
  passwords: 'Passwords',
  'password-detail': 'Login',
  'password-new': 'New login',
  projects: 'Projects',
  'project-detail': 'Project',
  'env-viewer': '.env file',
  notes: 'Secure notes',
  'note-detail': 'Note',
  'note-new': 'New note',
  shares: 'Shares',
  settings: 'More · Settings',
}

export default function App() {
  const screen = useAuthStore((s) => s.screen)
  const setScreen = useAuthStore((s) => s.setScreen)
  const resolveInitialScreen = useAuthStore((s) => s.resolveInitialScreen)
  const hydrateFromStorage = useAuthStore((s) => s.hydrateFromStorage)
  const status = useVaultStore((s) => s.status)
  const refreshStatus = useVaultStore((s) => s.refreshStatus)
  const route = useNavStore((s) => s.route)
  const hydrate = useVaultDataStore((s) => s.hydrate)
  const clearMemory = useVaultDataStore((s) => s.clearMemory)
  const applyTheme = usePrefsStore((s) => s.applyTheme)
  const [booted, setBooted] = useState(false)
  /** Only force unlock after we have been unlocked in this popup session. */
  const hadUnlockedRef = useRef(false)

  useEffect(() => {
    applyTheme()
  }, [applyTheme])

  // Boot once: load session + sync real vault status from the service worker
  useEffect(() => {
    let cancelled = false
    void (async () => {
      try {
        await hydrateFromStorage()
        const vaultStatus = await refreshStatus()
        if (cancelled) return
        if (vaultStatus === 'unlocked') hadUnlockedRef.current = true
        const next = resolveInitialScreen(vaultStatus === 'unlocked')
        setScreen(next)
        if (vaultStatus === 'unlocked') await hydrate()
        else clearMemory()
      } catch (err) {
        console.warn('[Envault] boot failed', err)
        if (!cancelled) {
          const hasAccount = Boolean(useAuthStore.getState().account)
          setScreen(hasAccount ? 'login' : 'welcome')
          clearMemory()
        }
      } finally {
        if (!cancelled) setBooted(true)
      }
    })()
    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    if (status === 'unlocked') hadUnlockedRef.current = true
  }, [status])

  // Lock while using home → unlock once (never bounce with UnlockScreen auto-skip)
  useEffect(() => {
    if (!booted) return
    if (
      status === 'locked' &&
      screen === 'home' &&
      hadUnlockedRef.current
    ) {
      hadUnlockedRef.current = false
      clearMemory()
      setScreen('unlock')
    }
  }, [booted, status, screen, clearMemory, setScreen])

  // Re-check SW status when popup gains focus (throttled)
  useEffect(() => {
    let last = 0
    function sync() {
      if (document.visibilityState !== 'visible') return
      const now = Date.now()
      if (now - last < 1500) return
      last = now
      void refreshStatus()
    }
    document.addEventListener('visibilitychange', sync)
    window.addEventListener('focus', sync)
    return () => {
      document.removeEventListener('visibilitychange', sync)
      window.removeEventListener('focus', sync)
    }
  }, [refreshStatus])

  const unlockedApp = screen === 'home'
  const title = unlockedApp
    ? (TITLES[route] ?? 'Envault')
    : (TITLES[screen] ?? 'Envault')

  return (
    <AppShell
      title={title}
      status={status}
      showNav={unlockedApp}
      bottom={unlockedApp ? <BottomNav /> : null}
    >
      {screen === 'welcome' && <WelcomeScreen />}
      {screen === 'register' && <RegisterScreen />}
      {screen === 'verify-email' && <VerifyEmailScreen />}
      {screen === 'login' && <LoginScreen />}
      {screen === 'forgot-password' && <ForgotPasswordScreen />}
      {screen === 'set-master' && <SetMasterPasswordScreen />}
      {screen === 'recovery-kit' && <RecoveryKitScreen />}
      {screen === 'recover-master' && <RecoverMasterPasswordScreen />}
      {screen === 'unlock' && <UnlockScreen />}
      {unlockedApp && (
        <>
          {route === 'dashboard' && <DashboardScreen />}
          {route === 'passwords' && <PasswordsScreen />}
          {route === 'password-new' && <PasswordFormScreen />}
          {route === 'password-detail' && <PasswordDetailScreen />}
          {route === 'projects' && <ProjectsScreen />}
          {route === 'project-detail' && <ProjectDetailScreen />}
          {route === 'env-viewer' && <EnvViewerScreen />}
          {route === 'notes' && <NotesScreen />}
          {route === 'note-new' && <NoteFormScreen />}
          {route === 'note-detail' && <NoteDetailScreen />}
          {route === 'shares' && <SharesScreen />}
          {route === 'settings' && <SettingsScreen />}
          <CommandPalette />
        </>
      )}
    </AppShell>
  )
}

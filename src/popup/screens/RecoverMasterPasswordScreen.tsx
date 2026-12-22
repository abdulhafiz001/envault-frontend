import { useEffect, useState, type FormEvent } from 'react'
import { Eye, EyeOff, KeyRound, Shield } from 'lucide-react'
import { api } from '@/shared/api/client'
import type { ApiUser, ApiVaultMeta, ApiWorkspace } from '@/shared/api/types'
import { Button, Field, Input } from '@/shared/components/ui'
import { isStrongEnough } from '@/shared/lib/password'
import { useAuthStore } from '@/shared/store/authStore'
import { useNavStore } from '@/shared/store/navStore'
import { usePrefsStore } from '@/shared/store/prefsStore'
import { useVaultDataStore } from '@/shared/store/vaultDataStore'
import { useVaultStore } from '@/shared/store/vaultStore'

export function RecoverMasterPasswordScreen() {
  const vaultMeta = useAuthStore((s) => s.vaultMeta)
  const setVaultMeta = useAuthStore((s) => s.setVaultMeta)
  const syncVaultRecover = useAuthStore((s) => s.syncVaultRecover)
  const setScreen = useAuthStore((s) => s.setScreen)
  const authBusy = useAuthStore((s) => s.authBusy)
  const recoverWithCode = useVaultStore((s) => s.recoverWithCode)
  const busy = useVaultStore((s) => s.busy)
  const hydrate = useVaultDataStore((s) => s.hydrate)
  const go = useNavStore((s) => s.go)
  const autoLockMinutes = usePrefsStore((s) => s.autoLockMinutes)

  const [recoveryCode, setRecoveryCode] = useState('')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState('')
  const [kitReady, setKitReady] = useState(
    Boolean(vaultMeta?.recoveryKitWrappedKey),
  )

  // Refresh vault meta so older sessions pick up recovery_kit_wrapped_key
  useEffect(() => {
    let cancelled = false
    void (async () => {
      try {
        const res = await api<{
          user: ApiUser
          workspace: ApiWorkspace
          vault: ApiVaultMeta
        }>('/me')
        if (cancelled || !res.vault?.master_key_salt || !res.vault.vault_key_wrapped)
          return
        setVaultMeta({
          saltB64: res.vault.master_key_salt,
          wrappedVaultKeyB64: res.vault.vault_key_wrapped,
          recoveryKitWrappedKey: res.vault.recovery_kit_wrapped_key ?? null,
          hasRecoveryKit:
            res.vault.has_recovery_kit ||
            Boolean(res.vault.recovery_kit_wrapped_key),
        })
        if (!cancelled) {
          setKitReady(Boolean(res.vault.recovery_kit_wrapped_key))
        }
      } catch {
        // keep local meta
      }
    })()
    return () => {
      cancelled = true
    }
  }, [setVaultMeta])

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    setError('')

    const kit = useAuthStore.getState().vaultMeta?.recoveryKitWrappedKey
    if (!kit) {
      setError(
        kitReady
          ? 'Recovery kit data is missing. Log out and log back in, then try again.'
          : 'No recovery kit is on file for this account. You cannot reset the master password without it.',
      )
      return
    }
    if (password !== confirm) {
      setError('New master passwords do not match.')
      return
    }
    if (!isStrongEnough(password)) {
      setError(
        'Use at least 10 characters with upper, lower, and a number.',
      )
      return
    }

    const result = await recoverWithCode({
      recoveryCode: recoveryCode.trim(),
      recoveryKitWrappedKey: kit,
      newMasterPassword: password,
      autoLockMs: Math.max(1, autoLockMinutes) * 60 * 1000,
    })

    if (!result.ok || !result.saltB64 || !result.wrappedVaultKeyB64) {
      setError(result.error ?? 'Recovery failed')
      return
    }

    const synced = await syncVaultRecover({
      saltB64: result.saltB64,
      wrappedVaultKeyB64: result.wrappedVaultKeyB64,
      recoveryKitWrappedKey:
        result.recoveryKitWrappedKey ?? kit,
    })
    if (!synced) {
      setError('Recovered locally but failed to sync with the server.')
      return
    }

    await hydrate()
    go('dashboard')
    setScreen('home')
  }

  const waiting = busy || authBusy

  return (
    <form
      className="animate-fade-up space-y-5"
      onSubmit={(e) => void onSubmit(e)}
    >
      <div className="text-center space-y-2">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[var(--color-accent-soft)] text-[var(--color-accent)] border border-[var(--color-accent-soft)]">
          <Shield size={22} />
        </div>
        <h2 className="text-lg font-bold tracking-tight">
          Recover master password
        </h2>
        <p className="text-xs text-[var(--color-ink-muted)] leading-relaxed max-w-xs mx-auto">
          Enter the recovery code from your kit, then choose a new master
          password. Your vault data stays encrypted — only the wrap is replaced.
        </p>
      </div>

      <div className="space-y-4">
        <Field label="Recovery code">
          <Input
            value={recoveryCode}
            onChange={(e) => setRecoveryCode(e.target.value)}
            autoComplete="off"
            autoFocus
            required
            placeholder="Paste your recovery code"
          />
        </Field>

        <Field label="New master password">
          <div className="relative flex items-center">
            <KeyRound
              size={16}
              className="absolute left-3.5 text-[var(--color-ink-muted)] pointer-events-none"
            />
            <Input
              type={showPassword ? 'text' : 'password'}
              className="pl-10 pr-10"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="new-password"
              required
            />
            <button
              type="button"
              onClick={() => setShowPassword(!showPassword)}
              className="absolute right-3.5 text-[var(--color-ink-muted)] hover:text-[var(--color-ink)] transition-colors"
              tabIndex={-1}
            >
              {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
            </button>
          </div>
        </Field>

        <Field label="Confirm new master password">
          <Input
            type={showPassword ? 'text' : 'password'}
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
            autoComplete="new-password"
            required
          />
        </Field>

        {error ? (
          <div className="rounded-lg bg-[var(--color-danger)]/10 p-2.5 text-xs font-medium text-[var(--color-danger)] border border-[var(--color-danger)]/20">
            {error}
          </div>
        ) : null}

        <Button type="submit" className="w-full" disabled={waiting}>
          {waiting ? 'Recovering…' : 'Reset master password'}
        </Button>

        <button
          type="button"
          className="w-full text-center text-xs text-[var(--color-ink-muted)] hover:text-[var(--color-accent)]"
          onClick={() => setScreen('unlock')}
        >
          Back to unlock
        </button>
      </div>
    </form>
  )
}

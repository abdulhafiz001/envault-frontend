import { ShieldCheck, Eye, EyeOff, KeyRound } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { Button, Card, Field, Input, PasswordStrength } from '@/shared/components/ui'
import { generateRecoveryCode, isStrongEnough } from '@/shared/lib/password'
import { useAuthStore } from '@/shared/store/authStore'
import { usePrefsStore } from '@/shared/store/prefsStore'
import { useVaultDataStore } from '@/shared/store/vaultDataStore'
import { useVaultStore } from '@/shared/store/vaultStore'

export function SetMasterPasswordScreen() {
  const setVaultMeta = useAuthStore((s) => s.setVaultMeta)
  const syncVaultSetup = useAuthStore((s) => s.syncVaultSetup)
  const setRecoveryCode = useAuthStore((s) => s.setRecoveryCode)
  const setScreen = useAuthStore((s) => s.setScreen)
  const authBusy = useAuthStore((s) => s.authBusy)
  const unlock = useVaultStore((s) => s.unlock)
  const wrapRecovery = useVaultStore((s) => s.wrapRecovery)
  const busy = useVaultStore((s) => s.busy)
  const hydrate = useVaultDataStore((s) => s.hydrate)
  const autoLockMinutes = usePrefsStore((s) => s.autoLockMinutes)

  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirm, setShowConfirm] = useState(false)
  const [error, setError] = useState('')

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    if (!isStrongEnough(password)) {
      setError('Use at least 10 characters with upper, lower, and a number.')
      return
    }
    if (password !== confirm) {
      setError('Passwords do not match.')
      return
    }

    const result = await unlock({
      masterPassword: password,
      autoLockMs: Math.max(1, autoLockMinutes) * 60 * 1000,
    })
    if (!result.ok || !result.saltB64 || !result.wrappedVaultKeyB64) {
      setError(result.error ?? 'Could not create vault key.')
      return
    }

    const recoveryCode = generateRecoveryCode()
    let recoveryKitWrappedKey: string
    try {
      recoveryKitWrappedKey = await wrapRecovery(recoveryCode)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Recovery wrap failed')
      return
    }

    const synced = await syncVaultSetup({
      saltB64: result.saltB64,
      wrappedVaultKeyB64: result.wrappedVaultKeyB64,
      recoveryKitWrappedKey,
    })
    if (!synced) {
      setError('Could not save vault setup to server.')
      return
    }

    setVaultMeta({
      saltB64: result.saltB64,
      wrappedVaultKeyB64: result.wrappedVaultKeyB64,
      kdfHint: 'argon2id',
      hasRecoveryKit: true,
    })
    await hydrate()
    setRecoveryCode(recoveryCode)
    setScreen('recovery-kit')
  }

  const pending = busy || authBusy

  return (
    <form
      className="animate-fade-up space-y-4"
      onSubmit={(e) => void onSubmit(e)}
    >
      <div className="space-y-1">
        <h2 className="text-lg font-semibold tracking-tight">Set master password</h2>
        <p className="text-xs text-[var(--color-ink-muted)] leading-relaxed">
          This is separate from your account password. It never leaves your device. If forgotten, only your recovery kit can restore your vault.
        </p>
      </div>

      <Card className="flex items-start gap-3 bg-[var(--color-accent-soft)]/50 border border-[var(--color-accent-soft)] p-3.5 rounded-xl text-xs leading-relaxed text-[var(--color-ink)]">
        <ShieldCheck
          size={18}
          className="mt-0.5 shrink-0 text-[var(--color-accent)]"
        />
        <p>
          <strong className="font-semibold text-[var(--color-accent)]">Zero-knowledge architecture:</strong> Envault never sees or transmits this key.
        </p>
      </Card>

      <div className="space-y-3.5 pt-1">
        <Field label="Master password">
          <div className="relative flex items-center">
            <KeyRound size={16} className="absolute left-3.5 text-[var(--color-ink-muted)] pointer-events-none" />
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
          <div className="pt-2">
            <PasswordStrength password={password} />
          </div>
        </Field>

        <Field label="Confirm master password">
          <div className="relative flex items-center">
            <KeyRound size={16} className="absolute left-3.5 text-[var(--color-ink-muted)] pointer-events-none" />
            <Input
              type={showConfirm ? 'text' : 'password'}
              className="pl-10 pr-10"
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              autoComplete="new-password"
              required
            />
            <button
              type="button"
              onClick={() => setShowConfirm(!showConfirm)}
              className="absolute right-3.5 text-[var(--color-ink-muted)] hover:text-[var(--color-ink)] transition-colors"
              tabIndex={-1}
            >
              {showConfirm ? <EyeOff size={16} /> : <Eye size={16} />}
            </button>
          </div>
        </Field>
      </div>

      {error ? (
        <div className="rounded-lg bg-[var(--color-danger)]/10 p-2.5 text-xs font-medium text-[var(--color-danger)] border border-[var(--color-danger)]/20">
          {error}
        </div>
      ) : null}

      <Button type="submit" className="w-full mt-2" disabled={pending}>
        {pending ? 'Creating vault…' : 'Create vault'}
      </Button>
    </form>
  )
}
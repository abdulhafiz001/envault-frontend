import { useEffect, useState, type FormEvent } from 'react'
import { ArrowLeft, MailCheck, RefreshCw, ShieldCheck } from 'lucide-react'
import { Button, Field, Input } from '@/shared/components/ui'
import { useAuthStore } from '@/shared/store/authStore'

export function VerifyEmailScreen() {
  const account = useAuthStore((s) => s.account)
  const verifyEmailCode = useAuthStore((s) => s.verifyEmailCode)
  const resendVerificationCode = useAuthStore((s) => s.resendVerificationCode)
  const logoutAccount = useAuthStore((s) => s.logoutAccount)
  const setScreen = useAuthStore((s) => s.setScreen)
  const authBusy = useAuthStore((s) => s.authBusy)
  const authError = useAuthStore((s) => s.authError)

  const [code, setCode] = useState('')
  const [error, setError] = useState('')
  const [info, setInfo] = useState('')
  const [cooldown, setCooldown] = useState(0)

  useEffect(() => {
    if (cooldown <= 0) return
    const timer = setInterval(() => {
      setCooldown((c) => Math.max(0, c - 1))
    }, 1000)
    return () => clearInterval(timer)
  }, [cooldown])

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    setError('')
    setInfo('')
    const clean = code.trim()
    if (clean.length !== 6) {
      setError('Enter the 6-digit verification code sent to your email.')
      return
    }
    const ok = await verifyEmailCode(clean)
    if (!ok) {
      const latest = useAuthStore.getState().authError
      setError(latest || 'Invalid or expired verification code.')
    }
  }

  async function onResend() {
    if (cooldown > 0 || authBusy) return
    setError('')
    setInfo('')
    const ok = await resendVerificationCode()
    if (ok) {
      setInfo('A new 6-digit verification code was sent. Check your inbox or spam folder.')
      setCooldown(30)
    } else {
      const latest = useAuthStore.getState().authError
      setError(latest || 'Could not resend verification code.')
    }
  }

  async function onChangeEmail() {
    await logoutAccount()
    setScreen('register')
  }

  return (
    <form
      className="animate-fade-up flex min-h-full flex-col justify-between space-y-5"
      onSubmit={(e) => void onSubmit(e)}
    >
      <div className="space-y-4">
        <div className="auth-hero rounded-3xl p-5 shadow-xs">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--color-accent-soft)] px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.16em] text-[var(--color-accent)]">
            <MailCheck size={12} />
            Verify email
          </span>
          <h2 className="font-display mt-3 text-2xl font-bold leading-tight tracking-tight">
            Check your inbox
          </h2>
          <p className="mt-1.5 text-xs leading-relaxed text-[var(--color-ink-muted)]">
            Enter the 6-digit code we sent to confirm your email before setting
            up your vault.
          </p>
          {account?.email ? (
            <div className="mt-3 inline-flex max-w-full items-center rounded-full border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-1 text-xs font-semibold text-[var(--color-ink)]">
              <span className="truncate">{account.email}</span>
            </div>
          ) : null}
        </div>

        <div className="rounded-3xl border border-[var(--color-border)] bg-[var(--color-surface-elevated)] p-4 shadow-xs space-y-4">
          <Field
            label="Verification code"
            hint="Expires in 15 minutes. Check spam if you don't see it."
          >
            <div className="relative flex items-center">
              <ShieldCheck
                size={16}
                className="pointer-events-none absolute left-3.5 text-[var(--color-ink-muted)]"
              />
              <Input
                className="pl-10 text-center font-semibold tracking-[0.35em]"
                value={code}
                onChange={(e) =>
                  setCode(e.target.value.replace(/\D/g, '').slice(0, 6))
                }
                inputMode="numeric"
                autoComplete="one-time-code"
                autoFocus
                required
                placeholder="000000"
              />
            </div>
          </Field>

          {(error || authError) && (
            <div className="rounded-2xl border border-[var(--color-danger)]/25 bg-[var(--color-danger)]/10 px-3 py-2.5 text-xs font-medium text-[var(--color-danger)]">
              {error || authError}
            </div>
          )}

          {info && !error ? (
            <div className="rounded-2xl border border-[var(--color-accent)]/25 bg-[var(--color-accent-soft)] px-3 py-2.5 text-xs font-medium text-[var(--color-ink)]">
              {info}
            </div>
          ) : null}

          <Button type="submit" className="w-full" disabled={authBusy}>
            {authBusy ? 'Verifying…' : 'Verify email'}
          </Button>

          <button
            type="button"
            disabled={authBusy || cooldown > 0}
            onClick={() => void onResend()}
            className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl py-1.5 text-xs font-medium text-[var(--color-ink-muted)] transition-colors hover:text-[var(--color-accent)] disabled:cursor-not-allowed disabled:opacity-50"
          >
            <RefreshCw size={13} />
            {cooldown > 0 ? `Resend code in ${cooldown}s` : 'Resend code'}
          </button>
        </div>
      </div>

      <button
        type="button"
        className="mt-auto inline-flex items-center justify-center gap-1.5 pb-1 pt-2 text-center text-xs font-medium text-[var(--color-ink-muted)] transition-colors hover:text-[var(--color-accent)]"
        onClick={() => void onChangeEmail()}
      >
        <ArrowLeft size={14} /> Use a different email
      </button>
    </form>
  )
}

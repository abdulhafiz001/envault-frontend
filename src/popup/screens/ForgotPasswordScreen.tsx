import { useState, type FormEvent } from 'react'
import { ArrowLeft, Eye, EyeOff, KeyRound, Mail, ShieldCheck } from 'lucide-react'
import { Button, Field, Input } from '@/shared/components/ui'
import { useAuthStore } from '@/shared/store/authStore'

type Step = 'email' | 'code'

export function ForgotPasswordScreen() {
  const setScreen = useAuthStore((s) => s.setScreen)
  const requestPasswordReset = useAuthStore((s) => s.requestPasswordReset)
  const resetAccountPassword = useAuthStore((s) => s.resetAccountPassword)
  const authBusy = useAuthStore((s) => s.authBusy)
  const authError = useAuthStore((s) => s.authError)

  const [step, setStep] = useState<Step>('email')
  const [email, setEmail] = useState('')
  const [code, setCode] = useState('')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState('')
  const [info, setInfo] = useState('')

  async function onSendCode(e: FormEvent) {
    e.preventDefault()
    setError('')
    setInfo('')
    const ok = await requestPasswordReset(email.trim())
    if (!ok) {
      setError(authError || 'Could not send reset code.')
      return
    }
    setInfo('If that account exists, a 6-digit code was emailed. Check inbox/spam.')
    setStep('code')
  }

  async function onReset(e: FormEvent) {
    e.preventDefault()
    setError('')
    if (password !== confirm) {
      setError('Passwords do not match.')
      return
    }
    if (code.trim().length !== 6) {
      setError('Enter the 6-digit code from your email.')
      return
    }
    const ok = await resetAccountPassword({
      email: email.trim(),
      code: code.trim(),
      password,
      passwordConfirmation: confirm,
    })
    if (!ok) {
      setError(authError || 'Could not reset password.')
      return
    }
    setScreen('login')
  }

  return (
    <form
      className="animate-fade-up flex min-h-full flex-col justify-between space-y-6"
      onSubmit={(e) => void (step === 'email' ? onSendCode(e) : onReset(e))}
    >
      <div className="space-y-4">
        <div className="auth-hero rounded-3xl p-5 shadow-xs">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--color-accent-soft)] px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.16em] text-[var(--color-accent)]">
            <KeyRound size={12} />
            Envault
          </span>
          <h2 className="font-display mt-3 text-2xl font-bold leading-tight tracking-tight">
            Forgot account password
          </h2>
          <p className="mt-1.5 text-xs leading-relaxed text-[var(--color-ink-muted)]">
            We’ll email a one-time code. This resets your account login only —
            not your vault master password.
          </p>
        </div>

        <div className="rounded-3xl border border-[var(--color-border)] bg-[var(--color-surface-elevated)] p-4 shadow-xs space-y-3.5">
          {step === 'email' ? (
            <Field label="Email">
              <div className="relative flex items-center">
                <Mail
                  size={16}
                  className="absolute left-3.5 text-[var(--color-ink-muted)] pointer-events-none"
                />
                <Input
                  type="email"
                  className="pl-10"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  autoComplete="username"
                  autoFocus
                  required
                />
              </div>
            </Field>
          ) : (
            <>
              <p className="text-xs text-[var(--color-ink-muted)]">
                Code sent to <strong>{email}</strong>
              </p>
              <Field label="6-digit code">
                <div className="relative flex items-center">
                  <ShieldCheck
                    size={16}
                    className="absolute left-3.5 text-[var(--color-ink-muted)] pointer-events-none"
                  />
                  <Input
                    className="pl-10 tracking-[0.3em] font-semibold"
                    value={code}
                    onChange={(e) =>
                      setCode(e.target.value.replace(/\D/g, '').slice(0, 6))
                    }
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    autoFocus
                    required
                    placeholder="••••••"
                  />
                </div>
              </Field>
              <Field label="New account password">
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
              <Field label="Confirm new password">
                <Input
                  type={showPassword ? 'text' : 'password'}
                  value={confirm}
                  onChange={(e) => setConfirm(e.target.value)}
                  autoComplete="new-password"
                  required
                />
              </Field>
            </>
          )}

          {(error || authError) && (
            <div className="rounded-lg bg-[var(--color-danger)]/10 p-2.5 text-xs font-medium text-[var(--color-danger)] border border-[var(--color-danger)]/20">
              {error || authError}
            </div>
          )}

          {info && !error ? (
            <div className="rounded-lg bg-[var(--color-accent-soft)]/50 p-2.5 text-xs text-[var(--color-ink)] border border-[var(--color-accent-soft)]">
              {info}
            </div>
          ) : null}

          <Button type="submit" className="w-full mt-2" disabled={authBusy}>
            {authBusy
              ? step === 'email'
                ? 'Sending…'
                : 'Updating…'
              : step === 'email'
                ? 'Send reset code'
                : 'Set new password'}
          </Button>

          {step === 'code' ? (
            <button
              type="button"
              className="w-full text-center text-xs text-[var(--color-ink-muted)] hover:text-[var(--color-accent)]"
              disabled={authBusy}
              onClick={() => void onSendCode({ preventDefault() {} } as FormEvent)}
            >
              Resend code
            </button>
          ) : null}
        </div>
      </div>

      <button
        type="button"
        className="mt-auto inline-flex items-center justify-center gap-1.5 pt-4 text-center text-xs font-medium text-[var(--color-ink-muted)] hover:text-[var(--color-accent)] transition-colors"
        onClick={() => setScreen('login')}
      >
        <ArrowLeft size={14} /> Back to login
      </button>
    </form>
  )
}

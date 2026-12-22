import { RefreshCw } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import {
  Button,
  Field,
  Input,
  PasswordStrength,
} from '@/shared/components/ui'
import { generatePassword } from '@/shared/lib/generator'
import { useAuthStore } from '@/shared/store/authStore'
import { useNavStore } from '@/shared/store/navStore'
import { useVaultDataStore } from '@/shared/store/vaultDataStore'
import { VAULT_LOCKED_ERROR } from '@/shared/store/vaultStore'

export function PasswordFormScreen() {
  const upsertLogin = useVaultDataStore((s) => s.upsertLogin)
  const clearMemory = useVaultDataStore((s) => s.clearMemory)
  const setScreen = useAuthStore((s) => s.setScreen)
  const go = useNavStore((s) => s.go)
  const [name, setName] = useState('')
  const [domain, setDomain] = useState('')
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [notes, setNotes] = useState('')
  const [totpSecret, setTotpSecret] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    if (!domain.trim() || !password) {
      setError('Domain and password are required.')
      return
    }
    setError('')
    setBusy(true)
    try {
      const item = await upsertLogin({
        name: name.trim() || domain.trim(),
        domain: domain.trim(),
        secret: {
          username: username.trim(),
          password,
          notes: notes.trim() || undefined,
          totpSecret: totpSecret.trim() || undefined,
        },
      })
      go('password-detail', item.id)
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Could not save login'
      if (message === VAULT_LOCKED_ERROR) {
        clearMemory()
        setScreen('unlock')
        return
      }
      setError(message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <form
      className="animate-fade-up space-y-3"
      onSubmit={(e) => void onSubmit(e)}
    >
      <Field label="Name">
        <Input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="GitHub"
        />
      </Field>
      <Field label="Domain">
        <Input
          value={domain}
          onChange={(e) => setDomain(e.target.value)}
          placeholder="github.com"
          required
        />
      </Field>
      <Field label="Username / email">
        <Input
          value={username}
          onChange={(e) => setUsername(e.target.value)}
        />
      </Field>
      <Field label="Password">
        <div className="flex gap-2">
          <Input
            type="text"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
          <Button
            type="button"
            variant="secondary"
            title="Generate"
            onClick={() => setPassword(generatePassword())}
          >
            <RefreshCw size={14} />
          </Button>
        </div>
        <div className="pt-2">
          <PasswordStrength password={password} />
        </div>
      </Field>
      <Field label="TOTP secret (optional)" hint="Base32 secret for 2FA codes">
        <Input
          value={totpSecret}
          onChange={(e) => setTotpSecret(e.target.value)}
          placeholder="JBSWY3DPEHPK3PXP"
        />
      </Field>
      <Field label="Notes">
        <Input value={notes} onChange={(e) => setNotes(e.target.value)} />
      </Field>
      {error ? (
        <p className="text-xs text-[var(--color-danger)]">{error}</p>
      ) : null}
      <div className="flex gap-2">
        <Button
          type="button"
          variant="ghost"
          className="flex-1"
          onClick={() => go('passwords')}
          disabled={busy}
        >
          Cancel
        </Button>
        <Button type="submit" className="flex-1" disabled={busy}>
          {busy ? 'Saving…' : 'Save login'}
        </Button>
      </div>
    </form>
  )
}

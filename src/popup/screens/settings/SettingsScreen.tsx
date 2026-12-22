import { LogOut } from 'lucide-react'
import { useState } from 'react'
import { Button, Card, Field, Input } from '@/shared/components/ui'
import { useAuthStore } from '@/shared/store/authStore'
import { useNavStore } from '@/shared/store/navStore'
import { usePrefsStore } from '@/shared/store/prefsStore'
import { useVaultDataStore } from '@/shared/store/vaultDataStore'
import { useVaultStore } from '@/shared/store/vaultStore'
import type { ShareExpiry } from '@/shared/types/vault'

export function SettingsScreen() {
  const account = useAuthStore((s) => s.account)
  const logoutAccount = useAuthStore((s) => s.logoutAccount)
  const setScreen = useAuthStore((s) => s.setScreen)
  const lock = useVaultStore((s) => s.lock)
  const clearMemory = useVaultDataStore((s) => s.clearMemory)
  const logins = useVaultDataStore((s) => s.logins)
  const notes = useVaultDataStore((s) => s.notes)
  const projects = useVaultDataStore((s) => s.projects)
  const autofillExceptions = useVaultDataStore((s) => s.autofillExceptions)
  const setAutofillExceptions = useVaultDataStore((s) => s.setAutofillExceptions)
  const prefs = usePrefsStore()
  const go = useNavStore((s) => s.go)
  const [exceptionInput, setExceptionInput] = useState('')
  const [exportMsg, setExportMsg] = useState('')
  const [busy, setBusy] = useState(false)

  async function lockAndExit() {
    clearMemory()
    await lock()
    setScreen('unlock')
  }

  function exportDecrypted() {
    if (
      !confirm(
        'Export decrypted vault data to a JSON file on this device? Anyone with the file can read your secrets.',
      )
    ) {
      return
    }
    const blob = new Blob(
      [JSON.stringify({ logins, notes, projects }, null, 2)],
      { type: 'application/json' },
    )
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `envault-export-${Date.now()}.json`
    a.click()
    URL.revokeObjectURL(url)
    setExportMsg('Export downloaded.')
  }

  return (
    <div className="animate-fade-up space-y-3">
      <Card className="space-y-3 text-sm">
        <div className="space-y-0.5">
          <p className="font-semibold">{account?.name ?? 'Account'}</p>
          <p className="text-xs text-[var(--color-ink-muted)]">
            {account?.email ?? 'Not signed in'}
          </p>
        </div>
        <Button
          variant="secondary"
          className="w-full text-[var(--color-danger)] border-[var(--color-danger)]/30 hover:bg-[var(--color-danger)]/10"
          disabled={busy}
          onClick={() => {
            void (async () => {
              setBusy(true)
              try {
                clearMemory()
                await lock()
                go('dashboard')
                await logoutAccount()
              } finally {
                setBusy(false)
              }
            })()
          }}
        >
          <LogOut size={15} />
          {busy ? 'Logging out…' : 'Log out'}
        </Button>
      </Card>

      <Card className="space-y-3 text-sm">
        <p className="font-semibold">Security</p>
        <Field
          label="Stay unlocked for"
          hint="Applies the next time you unlock. Default is 24 hours."
        >
          <select
            className="w-full rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-elevated)] px-3 py-2 text-sm"
            value={String(prefs.autoLockMinutes)}
            onChange={(e) =>
              prefs.setPrefs({
                autoLockMinutes: Number(e.target.value) || 24 * 60,
              })
            }
          >
            <option value="15">15 minutes</option>
            <option value="60">1 hour</option>
            <option value="480">8 hours</option>
            <option value="1440">24 hours</option>
            <option value="10080">7 days</option>
          </select>
        </Field>
        <Field label="Clipboard clear (seconds)">
          <Input
            type="number"
            min={5}
            max={300}
            value={prefs.clipboardClearSeconds}
            onChange={(e) =>
              prefs.setPrefs({
                clipboardClearSeconds: Number(e.target.value) || 30,
              })
            }
          />
        </Field>
        <Button
          variant="secondary"
          className="w-full"
          onClick={() => void lockAndExit()}
        >
          Lock vault now
        </Button>
      </Card>

      <Card className="space-y-3 text-sm">
        <p className="font-semibold">Preferences</p>
        <Field label="Theme">
          <select
            className="w-full rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-elevated)] px-3 py-2 text-sm"
            value={prefs.theme}
            onChange={(e) =>
              prefs.setPrefs({ theme: e.target.value as 'light' | 'dark' })
            }
          >
            <option value="light">Light</option>
            <option value="dark">Dark</option>
          </select>
        </Field>
        <Field label="Default share expiry">
          <select
            className="w-full rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-elevated)] px-3 py-2 text-sm"
            value={prefs.defaultShareExpiry}
            onChange={(e) =>
              prefs.setPrefs({
                defaultShareExpiry: e.target.value as ShareExpiry,
              })
            }
          >
            <option value="1h">1 hour</option>
            <option value="1d">1 day</option>
            <option value="7d">7 days</option>
            <option value="never">Never</option>
          </select>
        </Field>
        <label className="flex items-center gap-2">
          <input
            type="checkbox"
            checked={prefs.autofillEnabled}
            onChange={(e) =>
              prefs.setPrefs({ autofillEnabled: e.target.checked })
            }
          />
          Autofill enabled
        </label>
      </Card>

      <Card className="space-y-2 text-sm">
        <p className="font-semibold">Autofill exceptions</p>
        <div className="flex gap-2">
          <Input
            placeholder="example.com"
            value={exceptionInput}
            onChange={(e) => setExceptionInput(e.target.value)}
          />
          <Button
            variant="secondary"
            onClick={() => {
              const d = exceptionInput.trim().toLowerCase()
              if (!d) return
              void setAutofillExceptions([
                ...new Set([...autofillExceptions, d]),
              ])
              setExceptionInput('')
            }}
          >
            Add
          </Button>
        </div>
        <ul className="space-y-1 text-xs">
          {autofillExceptions.map((d) => (
            <li key={d} className="flex justify-between">
              <span>{d}</span>
              <button
                type="button"
                className="text-[var(--color-danger)]"
                onClick={() =>
                  void setAutofillExceptions(
                    autofillExceptions.filter((x) => x !== d),
                  )
                }
              >
                Remove
              </button>
            </li>
          ))}
        </ul>
      </Card>

      <Card className="space-y-2 border-[var(--color-danger)]/30 text-sm">
        <p className="font-semibold text-[var(--color-danger)]">Danger zone</p>
        <Button variant="secondary" className="w-full" onClick={exportDecrypted}>
          Export decrypted JSON
        </Button>
        {exportMsg ? (
          <p className="text-xs text-[var(--color-accent)]">{exportMsg}</p>
        ) : null}
        <Button
          variant="danger"
          className="w-full"
          onClick={() => {
            if (!confirm('Delete local account data from this browser?')) return
            localStorage.clear()
            void chrome.storage.local.clear()
            clearMemory()
            go('dashboard')
            setScreen('welcome')
            location.reload()
          }}
        >
          Delete local account data
        </Button>
      </Card>

      <button
        type="button"
        className="w-full text-center text-xs text-[var(--color-ink-muted)] underline"
        onClick={() => chrome.runtime.openOptionsPage()}
      >
        Open full options page
      </button>
    </div>
  )
}

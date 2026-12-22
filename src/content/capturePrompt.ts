type CaptureHandlers = {
  onSave: () => Promise<{ ok: boolean; error?: string }>
  onNever: () => void
  onDismiss: () => void
}

export interface CapturePromptOptions {
  domain: string
  username: string
  unlocked: boolean
  mode?: 'save' | 'update'
}

export interface ActiveCapturePrompt {
  host: HTMLDivElement
  ensureMounted: () => void
  remove: () => void
}

let activePrompt: ActiveCapturePrompt | null = null

export function getActiveCapturePrompt(): ActiveCapturePrompt | null {
  return activePrompt
}

export function dismissCapturePrompt(): void {
  activePrompt?.remove()
  activePrompt = null
}

/**
 * Isolated save prompt (Shadow DOM) so host page CSS cannot hide or break it.
 * Clean flat curved design (no gradients), resilient against SPA DOM wipes.
 */
export function showCapturePrompt(
  opts: CapturePromptOptions,
  handlers: CaptureHandlers,
): ActiveCapturePrompt {
  dismissCapturePrompt()

  const isUpdate = opts.mode === 'update'
  const primaryLabel = isUpdate ? 'Update' : 'Save'
  const savingLabel = isUpdate ? 'Updating…' : 'Saving…'
  const savedLabel = isUpdate ? 'Updated' : 'Saved'
  const savedStatus = isUpdate
    ? 'Password updated in Envault ✓'
    : 'Saved to Envault ✓'

  const host = document.createElement('div')
  host.id = 'envault-capture-host'
  host.style.cssText = [
    'all: initial !important',
    'position: fixed !important',
    'z-index: 2147483647 !important',
    'right: 24px !important',
    'bottom: 24px !important',
    'display: block !important',
    'visibility: visible !important',
    'opacity: 1 !important',
    'pointer-events: auto !important',
  ].join('; ')

  const shadow = host.attachShadow({ mode: 'closed' })
  const style = document.createElement('style')
  style.textContent = `
    @keyframes envaultSlideIn {
      from { opacity: 0; transform: translateY(12px) scale(0.98); }
      to { opacity: 1; transform: translateY(0) scale(1); }
    }
    * { box-sizing: border-box; font-family: 'Segoe UI', system-ui, -apple-system, sans-serif; }
    .card {
      width: 380px;
      max-width: calc(100vw - 32px);
      background: #ffffff;
      color: #0f1c17;
      border: 1px solid #cfe0d7;
      border-radius: 20px;
      box-shadow: 0 18px 44px rgba(15, 28, 23, 0.18);
      padding: 20px 22px;
      animation: envaultSlideIn 180ms ease-out;
    }
    .top {
      display: flex;
      align-items: flex-start;
      justify-content: space-between;
      gap: 12px;
      margin-bottom: 10px;
    }
    .badge {
      display: inline-block;
      font-size: 11px;
      font-weight: 700;
      letter-spacing: 0.12em;
      text-transform: uppercase;
      color: #1f7a57;
      background: #d8f0e5;
      padding: 4px 10px;
      border-radius: 999px;
      margin-bottom: 8px;
    }
    .title {
      font-size: 16px;
      font-weight: 700;
      line-height: 1.35;
      color: #0f1c17;
    }
    .close {
      border: 0;
      background: #eef5f1;
      color: #5a6b63;
      width: 30px;
      height: 30px;
      border-radius: 999px;
      cursor: pointer;
      font-size: 17px;
      line-height: 1;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
    }
    .close:hover { background: #d8f0e5; color: #0f1c17; }
    .meta {
      font-size: 13px;
      color: #5a6b63;
      line-height: 1.5;
      margin-bottom: 16px;
    }
    .user-pill {
      display: inline-block;
      margin-top: 8px;
      padding: 6px 12px;
      border-radius: 12px;
      background: #eef5f1;
      border: 1px solid #cfe0d7;
      color: #0f1c17;
      font-weight: 600;
      font-size: 13px;
      max-width: 100%;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .status {
      font-size: 13px;
      border-radius: 12px;
      padding: 9px 12px;
      margin-bottom: 12px;
      display: none;
    }
    .status.error {
      display: block;
      background: #fef3f2;
      color: #b42318;
      border: 1px solid #fecdca;
    }
    .status.ok {
      display: block;
      background: #d8f0e5;
      color: #1f7a57;
      border: 1px solid #a6dfc5;
      font-weight: 600;
    }
    .actions {
      display: flex;
      gap: 10px;
      flex-wrap: wrap;
    }
    .btn {
      border-radius: 13px;
      padding: 10px 15px;
      font-size: 13px;
      font-weight: 600;
      cursor: pointer;
      transition: filter 120ms ease, background 120ms ease;
    }
    .btn:disabled { opacity: 0.6; cursor: not-allowed; }
    .btn-primary {
      border: 0;
      background: #1f7a57;
      color: #ffffff;
      flex: 1;
    }
    .btn-primary:hover:not(:disabled) { filter: brightness(1.08); }
    .btn-ghost {
      border: 1px solid #cfe0d7;
      background: #f6faf8;
      color: #0f1c17;
    }
    .btn-ghost:hover:not(:disabled) { background: #e8f3ee; }
  `

  const root = document.createElement('div')
  root.className = 'card'

  const accountLine = opts.username
    ? `<div class="user-pill">${escapeHtml(opts.username)}</div>`
    : ''

  const heading = isUpdate
    ? `Update password for ${escapeHtml(opts.domain)}?`
    : `Save login for ${escapeHtml(opts.domain)}?`

  const helperText = opts.unlocked
    ? isUpdate
      ? 'Replace the saved password for this account in your Envault vault.'
      : 'Store this login encrypted in your Envault vault.'
    : 'Your vault is locked. Unlock the Envault extension in your toolbar, then click Save.'

  root.innerHTML = `
    <div class="top">
      <div>
        <span class="badge">Envault</span>
        <div class="title">${heading}</div>
      </div>
      <button type="button" class="close" data-act="dismiss" aria-label="Close">×</button>
    </div>
    <div class="meta">
      <div>${escapeHtml(helperText)}</div>
      ${accountLine}
    </div>
    <div class="status" data-role="status"></div>
    <div class="actions">
      <button type="button" class="btn btn-primary" data-act="save">${primaryLabel}</button>
      <button type="button" class="btn btn-ghost" data-act="dismiss">Not now</button>
      <button type="button" class="btn btn-ghost" data-act="never">Never</button>
    </div>
  `

  const statusEl = root.querySelector<HTMLDivElement>('[data-role="status"]')!
  const saveBtn = root.querySelector<HTMLButtonElement>('[data-act="save"]')!

  let removed = false

  const instance: ActiveCapturePrompt = {
    host,
    ensureMounted: () => {
      if (removed) return
      if (!host.isConnected && document.documentElement) {
        document.documentElement.appendChild(host)
      }
    },
    remove: () => {
      removed = true
      host.remove()
      if (activePrompt === instance) {
        activePrompt = null
      }
    },
  }

  root.addEventListener('click', (e) => {
    const t = (e.target as HTMLElement).closest('button') as HTMLButtonElement | null
    if (!t || t.disabled) return
    const act = t.dataset.act

    if (act === 'save') {
      saveBtn.disabled = true
      saveBtn.textContent = savingLabel
      statusEl.className = 'status'
      statusEl.textContent = ''
      void handlers
        .onSave()
        .then((res) => {
          if (res.ok) {
            statusEl.className = 'status ok'
            statusEl.textContent = savedStatus
            saveBtn.textContent = savedLabel
            setTimeout(() => instance.remove(), 1100)
          } else {
            saveBtn.disabled = false
            saveBtn.textContent = primaryLabel
            statusEl.className = 'status error'
            statusEl.textContent =
              res.error === 'Vault is locked'
                ? 'Unlock the Envault extension in your toolbar first, then click Save again.'
                : res.error || 'Could not save login. Try again.'
          }
        })
        .catch(() => {
          saveBtn.disabled = false
          saveBtn.textContent = primaryLabel
          statusEl.className = 'status error'
          statusEl.textContent =
            'Could not reach Envault. Reload the page and try again.'
        })
      return
    }

    if (act === 'never') {
      handlers.onNever()
      instance.remove()
      return
    }

    if (act === 'dismiss') {
      handlers.onDismiss()
      instance.remove()
    }
  })

  shadow.appendChild(style)
  shadow.appendChild(root)
  document.documentElement.appendChild(host)

  activePrompt = instance
  return instance
}

function escapeHtml(s: string): string {
  return s
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
}

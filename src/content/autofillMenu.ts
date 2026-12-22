export interface AutofillOption {
  id: string
  username: string
  domain: string
}

export function showAutofillMenu(
  anchor: HTMLElement,
  options: AutofillOption[],
  onPick: (id: string) => void,
): () => void {
  document.getElementById('envault-autofill')?.remove()
  if (!options.length) return () => undefined

  const rect = anchor.getBoundingClientRect()
  const menu = document.createElement('div')
  menu.id = 'envault-autofill'
  menu.style.cssText = `
    position: fixed; z-index: 2147483647;
    left: ${Math.max(8, rect.left)}px; top: ${rect.bottom + 4}px;
    min-width: ${Math.max(220, rect.width)}px; max-width: 320px;
    background:#fff; border:1px solid #d5e0db; border-radius:10px;
    box-shadow:0 8px 24px rgba(15,28,23,.16);
    font: 13px Segoe UI, system-ui, sans-serif; overflow:hidden;
  `
  menu.innerHTML = options
    .map(
      (o) => `
      <button data-id="${o.id}" style="
        display:flex;width:100%;text-align:left;gap:8px;align-items:center;
        border:0;background:transparent;padding:10px 12px;cursor:pointer;
      ">
        <img src="https://www.google.com/s2/favicons?domain=${encodeURIComponent(o.domain)}&sz=32"
          width="16" height="16" alt="" style="border-radius:3px" />
        <span>
          <div style="font-weight:600">${escapeHtml(o.username || '(no username)')}</div>
          <div style="color:#5a6b63;font-size:11px">${escapeHtml(o.domain)}</div>
        </span>
      </button>`,
    )
    .join('')

  menu.addEventListener('mousedown', (e) => {
    e.preventDefault()
    const btn = (e.target as HTMLElement).closest('button') as HTMLButtonElement | null
    if (!btn?.dataset.id) return
    onPick(btn.dataset.id)
    menu.remove()
  })

  document.documentElement.appendChild(menu)
  const close = () => menu.remove()
  setTimeout(() => document.addEventListener('click', close, { once: true }), 0)
  return close
}

function escapeHtml(s: string): string {
  return s
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
}

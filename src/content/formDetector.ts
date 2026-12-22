export interface LoginFormFields {
  form: HTMLFormElement | null
  username: HTMLInputElement | null
  password: HTMLInputElement
}

const LAST_USER_STORAGE_KEY = 'envault.lastUsername'

/**
 * Reliable visibility check that rejects `display: none`, `visibility: hidden`,
 * `opacity: 0`, zero-sized inputs, and off-screen drawers/modals.
 */
export function isElementVisible(el: HTMLElement): boolean {
  if (!el.isConnected) return false
  const style = window.getComputedStyle(el)
  if (
    style.display === 'none' ||
    style.visibility === 'hidden' ||
    style.visibility === 'collapse' ||
    parseFloat(style.opacity || '1') < 0.05
  ) {
    return false
  }
  const rect = el.getBoundingClientRect()
  if (rect.width < 8 || rect.height < 8) return false
  // Off-screen hidden form traps (e.g. left: -9999px)
  if (rect.right < 0 || rect.bottom < 0) return false
  if (rect.left > window.innerWidth + 200) return false
  return true
}

/** Mark password inputs so toggling show-password (type="text") keeps tracking them. */
export function markPasswordField(el: HTMLInputElement): void {
  if (!el.dataset.envaultPw) {
    el.dataset.envaultPw = '1'
  }
}

export function isPasswordInput(el: Element | null): boolean {
  if (!(el instanceof HTMLInputElement)) return false
  if (el.hasAttribute('data-envault-ignore')) return false
  if (el.type === 'password') {
    markPasswordField(el)
    return true
  }
  if (el.dataset.envaultPw === '1') return true
  const ac = (el.autocomplete || '').toLowerCase()
  if (ac === 'current-password' || ac === 'new-password') {
    markPasswordField(el)
    return true
  }
  return false
}

export function findAllPasswordFields(
  root: ParentNode = document,
): HTMLInputElement[] {
  const inputs = Array.from(
    root.querySelectorAll<HTMLInputElement>(
      'input[type="password"]:not([data-envault-ignore]), input[data-envault-pw="1"]:not([data-envault-ignore]), input[autocomplete="current-password"]:not([data-envault-ignore])',
    ),
  )
  for (const el of inputs) markPasswordField(el)
  return inputs
}

export function findPasswordFields(
  root: ParentNode = document,
): HTMLInputElement[] {
  return findAllPasswordFields(root).filter(
    (el) => isElementVisible(el) || el === document.activeElement,
  )
}

export function rememberUsernameForOrigin(username: string): void {
  const trimmed = username.trim()
  if (!trimmed || trimmed.length > 256) return
  try {
    sessionStorage.setItem(LAST_USER_STORAGE_KEY, trimmed)
  } catch {
    // ignore storage errors on sandboxed iframes
  }
}

export function getRememberedUsernameForOrigin(): string {
  try {
    return sessionStorage.getItem(LAST_USER_STORAGE_KEY) || ''
  } catch {
    return ''
  }
}

export function isUsernameLikeInput(el: Element | null): boolean {
  if (!(el instanceof HTMLInputElement)) return false
  if (isPasswordInput(el)) return false
  if (el.type === 'hidden' || el.type === 'checkbox' || el.type === 'radio' || el.type === 'submit' || el.type === 'button') {
    return false
  }
  if (el.type === 'email') return true
  const ac = (el.autocomplete || '').toLowerCase()
  if (ac === 'username' || ac === 'email') return true
  const hay = `${el.name} ${el.id} ${el.placeholder}`.toLowerCase()
  return /user|email|login|account|identifier|phone/.test(hay)
}

export function findUsernameNear(
  password: HTMLInputElement,
): HTMLInputElement | null {
  const form = password.form
  const scope: ParentNode = form ?? document
  const candidates = Array.from(
    scope.querySelectorAll<HTMLInputElement>(
      'input[type="email"], input[type="text"], input[type="tel"], input:not([type]), input[autocomplete="username"], input[autocomplete="email"]',
    ),
  ).filter(
    (el) =>
      el !== password &&
      !isPasswordInput(el) &&
      (isElementVisible(el) || Boolean(el.value?.trim())),
  )

  if (!candidates.length) return null

  const before = candidates.filter(
    (c) =>
      (c.compareDocumentPosition(password) &
        Node.DOCUMENT_POSITION_FOLLOWING) !==
      0,
  )

  // Prefer preceding visible/populated username-like input
  const scoredBefore = before.filter((c) => isUsernameLikeInput(c))
  const filledScored = scoredBefore.filter((c) => Boolean(c.value?.trim()))
  if (filledScored.length) return filledScored.at(-1)!
  if (scoredBefore.length) return scoredBefore.at(-1)!

  const filledBefore = before.filter((c) => Boolean(c.value?.trim()))
  if (filledBefore.length) return filledBefore.at(-1)!

  return before.at(-1) ?? candidates[0] ?? null
}

export function collectLoginFields(password: HTMLInputElement): LoginFormFields {
  return {
    form: password.form,
    username: findUsernameNear(password),
    password,
  }
}

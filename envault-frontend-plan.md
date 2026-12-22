# Envault — Frontend Build Plan (for Cursor)

Browser extension: password manager + `.env` vault/sharer + secure notes saver.
Frontend: React + Vite. Backend: Laravel (separate plan). Icons: lucide-react.

Working name: **Envault**. Rename freely if you land on something else — the
plan doesn't depend on it.

---

## 1. Core Product Decisions (locked in)

- **Encryption model: zero-knowledge.** Master password is never sent to the
  server. It's run through Argon2id (via a WASM lib like `argon2-browser`, or
  PBKDF2 via native WebCrypto as a fallback) to derive an AES-256-GCM key,
  entirely in the browser. The server only ever stores ciphertext + salts +
  non-secret metadata (item name, description, domain — needed for search and
  list rendering).
- **Two separate "passwords" exist and must never be conflated:**
  1. **Account password** — logs the user into their Envault account (email +
     password, standard auth, can be reset via email).
  2. **Master password (Vault password)** — unlocks the encrypted vault
     locally. Cannot be reset without a recovery kit (see §7), because
     resetting it without one means losing all data by design.
- **MVP scope:** solo users only. Data model on the frontend should still
  namespace everything under a `workspace_id` (defaulting to the user's
  personal workspace) so team support later doesn't require a rewrite.
- **Browsers:** Chrome + Edge (Manifest V3, single codebase, both Chromium).
- **Styling:** Tailwind CSS + lucide-react. Recommend also using shadcn/ui
  primitives (already Tailwind-based) for accessible unstyled components you
  theme yourself — keeps things looking custom, not templated.

---

## 2. Extension Architecture (Manifest V3)

A browser extension isn't just "a React app" — it's four separate execution
contexts that all need to agree on state:

| Context | Role |
|---|---|
| **Popup** (React + Vite app) | Main UI: dashboard, vault, projects, settings. Opens when the toolbar icon is clicked. |
| **Background service worker** | Owns the "unlocked" session key in memory, listens for messages from content scripts, handles alarms (auto-lock timer), talks to the API. |
| **Content script** | Injected into every page. Detects login forms, detects form submission, injects the "Save this password?" prompt UI and the autofill dropdown. |
| **Options/full-tab page** | A full-page version of the app (not the tiny popup) for things like browsing all `.env` projects, viewing shared-item history, account settings — popup real estate is too small for these. |

**Critical security rule:** the decrypted vault key lives ONLY in the
background service worker's memory (never `localStorage`, never
`chrome.storage.local` unencrypted). Popup and content scripts ask the
background worker to decrypt/encrypt via `chrome.runtime.sendMessage` — they
never hold the key themselves. When the service worker is killed (MV3 workers
are ephemeral) or the auto-lock timer fires, the vault re-locks and the user
must re-enter their master password.

---

## 3. Suggested Project Structure

```
envault/
├── extension/
│   ├── manifest.json
│   ├── src/
│   │   ├── popup/              # React app — small popup window
│   │   │   ├── main.tsx
│   │   │   └── App.tsx
│   │   ├── options/             # React app — full tab page
│   │   │   ├── main.tsx
│   │   │   └── App.tsx
│   │   ├── background/
│   │   │   ├── index.ts         # service worker entry
│   │   │   ├── vaultSession.ts  # in-memory key holder, lock/unlock logic
│   │   │   ├── autoLock.ts      # chrome.alarms-based idle lock
│   │   │   └── messageRouter.ts
│   │   ├── content/
│   │   │   ├── formDetector.ts  # finds login forms, watches submit events
│   │   │   ├── capturePrompt.tsx# "Save this password?" injected banner
│   │   │   └── autofillMenu.tsx # inline dropdown suggestion on focus
│   │   ├── shared/
│   │   │   ├── crypto/          # WebCrypto wrappers, key derivation
│   │   │   ├── api/             # typed API client (fetch wrapper + endpoints)
│   │   │   ├── store/           # Zustand stores
│   │   │   ├── components/      # shared design-system components
│   │   │   ├── hooks/
│   │   │   └── types/
│   │   └── styles/
│   ├── vite.config.ts           # multi-entry build (popup, options, background, content)
│   └── package.json
```

---

## 4. State & Data Layer

- **Zustand** for local/UI state (unlock status, active project, modals).
- **TanStack Query** for all server data (projects, items, share links) —
  gives you caching, retries, and background refetch for free, which matters
  since a popup unmounts/remounts constantly.
- **Vault store** (Zustand, background-worker-backed): `locked | unlocked`,
  time-until-auto-lock, current derived key reference (never stored raw in
  Zustand itself — just a handle the background worker resolves).

### Local encrypted cache
Store the *encrypted* blobs in `chrome.storage.local` so the vault list
renders instantly even offline/before first unlock — only decrypt on demand,
in-memory, after the master password is entered.

---

## 5. Screens / Pages

### 5.1 Onboarding & Auth
- **Landing/Welcome** (first install) — quick 3-slide explainer: "Save
  passwords," "Share secrets safely," "Never lose an `.env` again." Skippable.
- **Register** — email, account password, name. Clear password-strength meter.
- **Set Master Password** — separate step, explicitly explained: *"This is
  different from your account password. It never leaves your device. If you
  forget it, only your recovery kit can restore your vault."* Strength meter
  + confirmation field.
- **Recovery Kit screen** — generates a printable/downloadable PDF-style card
  with a recovery code (a randomly generated key that also wraps the vault
  key, stored encrypted server-side). Force the user to acknowledge they've
  saved it before continuing.
- **Login** — email + account password. Then immediately followed by:
- **Unlock Vault** — master password prompt, shown every time the vault is
  locked (fresh install, timeout, manual lock, browser restart).

### 5.2 Dashboard (Home)
- Search bar (global — searches across passwords, `.env` items, and notes by
  name/description/domain).
- Quick stats: items saved, projects count, active shares, weak/reused
  password warnings (see §7 "stand-out features").
- Recent activity feed (item added, item shared, share viewed/expired).
- Quick actions: "+ New Project," "+ Save Note," "+ Add Password manually."

### 5.3 Password Manager
- **Saved Logins list** — grouped/sortable by domain, favicon per entry,
  last-used date, "weak/reused" badges.
- **Login detail view** — domain, username, password (masked, click-to-reveal
  + copy), notes field, "view password history" (previous versions if
  changed), delete/edit.
- **Capture prompt** (content script overlay, not a full page) — appears
  bottom-right after a detected login submission: "Save password for
  example.com?" with Save / Never for this site / Not now.
- **Autofill dropdown** (content script) — appears under focused
  username/password fields showing matching saved logins with favicon +
  username, click to fill.
- **Manual entry form** — for adding logins not captured automatically.

### 5.4 Projects & `.env` Vault
- **Projects list** — card grid, each card: name, description, file count,
  last updated, team/solo badge (future-proofing).
- **Project detail** — list of `.env` files/versions within it, "+ Add
  file/version," each row shows filename, last edited, quick actions
  (view, share, download, delete).
- **`.env` file viewer** — syntax-highlighted key=value view (values masked
  by default, click to reveal per line, or "reveal all" with a warning),
  copy single value / copy all / download `.env`.
- **Version history** — since `.env` files change over time, keep prior
  versions viewable/restorable, diff view is a nice stand-out addition.

### 5.5 Secure Notes / Content Saver
- **Items list** — same searchable list pattern as passwords, but generic:
  name + description + type tag (Secret Key, Recovery Phrase, Note, API
  Token, Custom).
- **Item detail/editor** — title, description, content (masked/revealed
  toggle for secret-typed items), tags, "copy" and "share" actions.
- **Type-specific icons** via lucide-react (key, file-text, shield, credit-card,
  etc.) so the list is visually scannable at a glance.

### 5.6 Sharing Flow
- **Share modal** (triggered from any item or `.env` file): recipient email,
  optional secret code toggle, optional expiry (1 hour / 1 day / 7 days /
  never), optional "view once" toggle.
- **Share management screen** — list of active shares you've sent: recipient,
  item, status (pending/viewed/expired/revoked), revoke button.
- **Recipient flow (public page, not extension)** — recipient clicks emailed
  link → lands on a minimal branded page → enters their email to confirm
  identity (+ secret code if set) → sees the decrypted content (this requires
  the frontend to handle recipient-side decryption too — see security note
  below) → copy/download actions, single "this link expires at X" banner.

  **Security note for Cursor:** true zero-knowledge sharing to a recipient
  without an Envault account is the hard part. The practical approach: the
  vault key for that specific shared item is itself encrypted with a key
  derived from the secret code (or a server-generated one-time token if no
  code is set), and that wrapped key travels in the URL fragment (`#`, never
  sent to the server in logs) or is emailed separately from the link. Flag
  this to your backend engineer — it changes the API contract for shares.

### 5.7 Settings / Profile
- Profile: name, email, avatar, change account password.
- Security: change master password (requires re-encrypting/re-wrapping vault
  key — expensive operation, show progress), manage recovery kit, active
  sessions/devices, auto-lock timer preference.
- Preferences: theme (light/dark), default share expiry, autofill on/off
  per-site exceptions list.
- Danger zone: export all data (encrypted or decrypted-to-file with big
  warning), delete account.

---

## 6. Design System Notes

- Use **lucide-react** consistently: `Lock`, `Unlock`, `KeyRound`, `FileKey2`,
  `Share2`, `Eye`/`EyeOff` (reveal toggle), `Copy`, `Download`, `ShieldCheck`,
  `Folder`, `FileText`, `Clock`, `AlertTriangle` (weak password), `Search`.
- A locked/unlocked visual state should be omnipresent — a small padlock
  indicator in the popup header that's always visible, since "is my vault
  currently unlocked" is the single most important thing a user needs to know
  at a glance.
- Favicons for domain-based items (passwords) make the list feel alive and
  trustworthy — fetch via a favicon service or `chrome://favicon` API.
- Empty states matter a lot here (first-run experience): illustrate "no
  passwords saved yet" / "no projects yet" with a friendly icon + one-line
  CTA rather than a blank list.
- Motion: subtle only — a soft slide/fade when unlocking the vault, a brief
  green check pulse on "saved" actions. Nothing gimmicky; this is a security
  tool, restraint reads as trustworthy.

---

## 7. Features You Didn't Mention But Should Consider (stand-out differentiators)

- **Password generator** — built into both the manual-entry form and the
  capture prompt ("weak password — generate a stronger one instead?").
- **Weak/reused password detection** — flag on the dashboard, since you
  already store domain + password, this is cheap to compute client-side.
- **Breach check (optional, privacy-safe)** — k-anonymity check against
  Have I Been Pwned's API (only sends a hash prefix, never the real
  password) — a well-known trust-building feature in this space.
- **TOTP/2FA code storage** — many password managers now double as an
  authenticator (store the TOTP secret alongside a login, generate the
  6-digit code in the item detail view). Big differentiator if you're
  competing with Bitwarden/1Password mentally.
- **Auto-clear clipboard** — copied passwords/secrets clear from clipboard
  after e.g. 30 seconds, a small thing that signals real security thinking.
- **Recovery kit** (mentioned above) — without this, a forgotten master
  password = permanent data loss, which is correct for zero-knowledge but
  needs an escape hatch users are warned about upfront.
- **Import from other password managers** — CSV import from
  Chrome/Bitwarden/1Password exports lowers the switching cost dramatically.
- **Audit/activity log per item** — "viewed," "shared," "copied" timestamps,
  useful for `.env` secrets especially (who accessed the DB password and
  when).
- **Command palette (Cmd/Ctrl+K)** — given search is core to the whole
  product ("find it fast" was explicitly a goal), a keyboard-driven quick
  search across everything is a strong, cheap-to-build differentiator.
- **Per-site autofill exceptions** — some sites break with autofill; let
  users disable it per domain.

---

## 8. Suggested Build Order (phases for Cursor)

1. **Scaffold** — Vite multi-entry MV3 extension, manifest, basic popup that
   renders "Hello Envault," background worker with a message-passing ping/pong
   to confirm the architecture works end to end.
2. **Auth screens** — Register, Login, Set Master Password, Unlock Vault
   (UI + local Zustand state only, no crypto yet — stub it).
3. **Crypto layer** — key derivation, encrypt/decrypt helpers, vault
   lock/unlock living in the background worker, wire it to the Unlock screen.
4. **Dashboard + navigation shell** — sidebar/nav, routing between sections
   (use a hash router or simple state-based routing — extensions don't get
   real URL navigation in a popup).
5. **Password manager** — saved logins list + detail view first (no capture
   yet, manual entry only), then wire up content-script capture + autofill.
6. **Projects & `.env` vault** — projects list, project detail, file viewer.
7. **Secure notes/content saver** — reuse the same list/detail pattern from
   §5.5, it's structurally identical to passwords/`.env` items.
8. **Sharing flow** — share modal + management screen + the public recipient
   page (this last part is technically a separate small web app, not part of
   the extension bundle).
9. **Settings/profile** + polish pass (empty states, animations, dark mode).
10. **Stand-out features** (§7) — generator, weak/reuse detection, TOTP,
    command palette — layer these in once the core loop works.

---

## 9. Open Items for the Backend Plan (flag, don't solve here)

- API contract for zero-knowledge sharing (wrapped-key-in-URL-fragment
  approach above).
- Rate limiting on the recipient "enter email + secret code" endpoint to
  prevent brute-forcing share codes.
- Workspace/team data model even though MVP is solo-only, per your answer.

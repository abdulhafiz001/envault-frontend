# Envault (browser extension)

Zero-knowledge password manager + `.env` vault + secure notes.  
Chrome / Edge Manifest V3 · React · Vite · CRXJS · Tailwind · Zustand

## Develop

```bash
npm install
npm run build
```

Load `dist/` as an unpacked extension at `chrome://extensions`.

For HMR during UI work:

```bash
npm run dev
```

Then load the CRXJS `dist` output Chrome prints / writes.

## Features (frontend complete vs plan)

| Area | Status |
|---|---|
| MV3 scaffold (popup / SW / content / options) | Done |
| Auth + master password + recovery kit (local) | Done |
| Argon2id / PBKDF2 + AES-GCM vault session in SW | Done |
| Dashboard + bottom nav + Ctrl/Cmd+K palette | Done |
| Password manager + capture prompt + autofill | Done |
| Projects / `.env` versions + viewer/diff | Done |
| Secure notes | Done |
| Sharing modal + recipient page (local demo) | Done |
| Settings, theme, exceptions, export | Done |
| Generator, weak/reuse, TOTP, clipboard clear | Done |
| Laravel API sync | Not yet (local encrypted cache only) |

## Security notes

- Vault key lives only in the background service worker memory.
- Vault snapshot is encrypted at rest in `chrome.storage.local`.
- Share recipient flow is a **same-profile local demo** until the backend ships wrapped-key-in-fragment shares.

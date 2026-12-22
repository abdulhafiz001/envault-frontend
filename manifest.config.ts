import { defineManifest } from '@crxjs/vite-plugin'

function apiHostPermissions(): string[] {
  const raw = process.env.VITE_API_URL || 'http://127.0.0.1:8000/api'
  try {
    const u = new URL(raw)
    return [`${u.protocol}//${u.host}/*`]
  } catch {
    return ['http://127.0.0.1:8000/*', 'http://localhost:8000/*']
  }
}

export default defineManifest({
  manifest_version: 3,
  name: 'Envault',
  version: '0.3.8',
  description:
    'Zero-knowledge password manager, .env vault, and secure notes.',
  icons: {
    16: 'public/icons/icon-16.png',
    32: 'public/icons/icon-32.png',
    48: 'public/icons/icon-48.png',
    128: 'public/icons/icon-128.png',
  },
  action: {
    default_popup: 'src/popup/index.html',
    default_title: 'Envault',
    default_icon: {
      16: 'public/icons/icon-16.png',
      32: 'public/icons/icon-32.png',
      48: 'public/icons/icon-48.png',
      128: 'public/icons/icon-128.png',
    },
  },
  options_ui: {
    page: 'src/options/index.html',
    open_in_tab: true,
  },
  background: {
    // Unique filename required — CRXJS clashes when multiple entries are index.ts
    service_worker: 'src/background/service-worker.ts',
    type: 'module',
  },
  content_scripts: [
    {
      matches: ['http://*/*', 'https://*/*'],
      js: ['src/content/content-script.ts'],
      run_at: 'document_idle',
    },
  ],
  permissions: ['storage', 'alarms', 'clipboardWrite', 'webNavigation', 'tabs'],
  host_permissions: [
    'http://*/*',
    'https://*/*',
    'http://127.0.0.1:8000/*',
    'http://localhost:8000/*',
    ...apiHostPermissions(),
  ],
})

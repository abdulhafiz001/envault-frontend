import { create } from 'zustand'
import { api } from '@/shared/api/client'
import {
  apiTypeToNoteType,
  noteTypeToApi,
  type ApiEnvFile,
  type ApiProject,
  type ApiShare,
  type ApiVaultItem,
} from '@/shared/api/types'
import { encryptSharePayload } from '@/shared/crypto/shareWrap'
import { newId } from '@/shared/lib/id'
import type {
  ActivityEvent,
  EnvFileRecord,
  LoginItem,
  NoteItem,
  ProjectItem,
  ShareExpiry,
  ShareRecord,
} from '@/shared/types/vault'
import { useVaultStore } from './vaultStore'

function unwrap<T>(body: T | { data: T }): T {
  if (body && typeof body === 'object' && 'data' in (body as object)) {
    return (body as { data: T }).data
  }
  return body as T
}

function asList<T>(value: unknown): T[] {
  if (Array.isArray(value)) return value as T[]
  if (value && typeof value === 'object' && 'data' in value) {
    const inner = (value as { data: unknown }).data
    if (Array.isArray(inner)) return inner as T[]
  }
  return []
}

async function ensureVaultReady(): Promise<void> {
  await useVaultStore.getState().ensureUnlocked()
}

interface VaultDataState {
  logins: LoginItem[]
  notes: NoteItem[]
  projects: ProjectItem[]
  shares: ShareRecord[]
  activity: ActivityEvent[]
  autofillExceptions: string[]
  hydrated: boolean
  busy: boolean

  hydrate: () => Promise<void>
  clearMemory: () => void
  pushActivity: (label: string, kind?: string, itemId?: string) => void

  upsertLogin: (
    input: Omit<LoginItem, 'id' | 'kind' | 'createdAt' | 'updatedAt' | 'workspaceId'> & {
      id?: string
    },
  ) => Promise<LoginItem>
  deleteLogin: (id: string) => Promise<void>

  upsertNote: (
    input: Omit<NoteItem, 'id' | 'kind' | 'createdAt' | 'updatedAt' | 'workspaceId'> & {
      id?: string
    },
  ) => Promise<NoteItem>
  deleteNote: (id: string) => Promise<void>

  upsertProject: (input: {
    id?: string
    name: string
    description?: string
  }) => Promise<ProjectItem>
  deleteProject: (id: string) => Promise<void>
  addEnvVersion: (
    projectId: string,
    filename: string,
    content: string,
  ) => Promise<EnvFileRecord>
  deleteEnvFile: (projectId: string, fileId: string) => Promise<void>

  createShare: (input: {
    itemKind: 'login' | 'note' | 'env'
    itemId: string
    itemName: string
    recipientEmail: string
    secretCode?: string
    expiry: ShareExpiry
    viewOnce: boolean
    plaintext: string
  }) => Promise<ShareRecord>
  revokeShare: (id: string) => Promise<void>
  setAutofillExceptions: (domains: string[]) => Promise<void>
}

function expiryToIso(expiry: ShareExpiry): string | null {
  if (expiry === 'never') return null
  const ms =
    expiry === '1h' ? 3_600_000 : expiry === '1d' ? 86_400_000 : 7 * 86_400_000
  return new Date(Date.now() + ms).toISOString()
}

async function decryptItemSecret(
  item: ApiVaultItem,
): Promise<Record<string, unknown>> {
  const decrypt = useVaultStore.getState().decrypt
  const json = await decrypt(item.ciphertext, item.iv)
  return JSON.parse(json) as Record<string, unknown>
}

async function mapLogin(item: ApiVaultItem): Promise<LoginItem> {
  const secret = await decryptItemSecret(item)
  return {
    id: item.id,
    workspaceId: item.workspace_id,
    kind: 'login',
    name: item.name,
    domain: item.domain ?? '',
    description: item.description ?? undefined,
    lastUsedAt: item.last_used_at ?? undefined,
    createdAt: item.created_at,
    updatedAt: item.updated_at,
    secret: {
      username: item.username ?? String(secret.username ?? ''),
      password: String(secret.password ?? ''),
      notes: secret.notes ? String(secret.notes) : undefined,
      totpSecret: secret.totpSecret ? String(secret.totpSecret) : undefined,
      passwordHistory: Array.isArray(secret.passwordHistory)
        ? (secret.passwordHistory as LoginItem['secret']['passwordHistory'])
        : [],
    },
  }
}

async function mapNote(item: ApiVaultItem): Promise<NoteItem> {
  const secret = await decryptItemSecret(item)
  return {
    id: item.id,
    workspaceId: item.workspace_id,
    kind: 'note',
    name: item.name,
    description: item.description ?? undefined,
    noteType: apiTypeToNoteType(item.type),
    tags: item.tags ?? [],
    createdAt: item.created_at,
    updatedAt: item.updated_at,
    secret: { content: String(secret.content ?? '') },
  }
}

async function mapEnvFile(file: ApiEnvFile): Promise<EnvFileRecord> {
  const decrypt = useVaultStore.getState().decrypt
  const versions = []
  for (const v of asList<NonNullable<ApiEnvFile['versions']>[number]>(
    file.versions,
  )) {
    const content = await decrypt(v.ciphertext, v.iv)
    versions.push({
      id: v.id,
      filename: file.name,
      content,
      createdAt: v.created_at,
    })
  }
  return {
    id: file.id,
    filename: file.name,
    updatedAt: file.updated_at,
    versions,
  }
}

async function mapProject(project: ApiProject): Promise<ProjectItem> {
  const files: EnvFileRecord[] = []
  for (const f of asList<ApiEnvFile>(project.env_files)) {
    files.push(await mapEnvFile(f))
  }
  return {
    id: project.id,
    workspaceId: project.workspace_id,
    kind: 'project',
    name: project.name,
    description: project.description ?? undefined,
    solo: true,
    createdAt: project.created_at,
    updatedAt: project.updated_at,
    files,
  }
}

function mapShare(share: ApiShare, itemName = 'Shared item'): ShareRecord {
  return {
    id: share.id,
    workspaceId: '',
    itemKind: share.shareable_type.toLowerCase().includes('env')
      ? 'env'
      : 'note',
    itemId: share.shareable_id,
    itemName,
    recipientEmail: share.recipient_email,
    hasSecretCode: share.has_secret_code,
    expiry: 'never',
    expiresAt: share.expires_at,
    viewOnce: false,
    status:
      share.status === 'revoked'
        ? 'revoked'
        : share.status === 'expired'
          ? 'expired'
          : 'pending',
    wrapToken: share.public_token,
    ciphertextB64: '',
    createdAt: share.created_at,
  }
}

export const useVaultDataStore = create<VaultDataState>((set, get) => ({
  logins: [],
  notes: [],
  projects: [],
  shares: [],
  activity: [],
  autofillExceptions: [],
  hydrated: false,
  busy: false,

  clearMemory: () =>
    set({
      logins: [],
      notes: [],
      projects: [],
      shares: [],
      activity: [],
      hydrated: false,
      busy: false,
    }),

  pushActivity: (label, kind = 'info', itemId) => {
    const event: ActivityEvent = {
      id: newId('act'),
      at: new Date().toISOString(),
      kind,
      label,
      itemId,
    }
    set((s) => ({ activity: [event, ...s.activity].slice(0, 50) }))
  },

  hydrate: async () => {
    set({ busy: true })
    try {
      await ensureVaultReady()
      const [itemsRes, projectsRes, sharesRes] = await Promise.all([
        api<{ data: ApiVaultItem[] } | ApiVaultItem[]>('/vault-items'),
        api<{ data: ApiProject[] } | ApiProject[]>('/projects'),
        api<{ data: ApiShare[] } | ApiShare[]>('/shares'),
      ])

      const items = asList<ApiVaultItem>(itemsRes)
      const projectsRaw = asList<ApiProject>(projectsRes)
      const sharesRaw = asList<ApiShare>(sharesRes)

      // Load full project details (env files + versions)
      const projectsDetailed = await Promise.all(
        projectsRaw.map(async (p) =>
          unwrap(await api<ApiProject | { data: ApiProject }>(`/projects/${p.id}`)),
        ),
      )

      const logins: LoginItem[] = []
      const notes: NoteItem[] = []
      for (const item of items) {
        try {
          if (item.type === 'login') logins.push(await mapLogin(item))
          else notes.push(await mapNote(item))
        } catch (err) {
          console.warn('[Envault] skipped vault item', item.id, err)
        }
      }

      const projects: ProjectItem[] = []
      for (const p of projectsDetailed) {
        try {
          projects.push(await mapProject(p))
        } catch (err) {
          console.warn('[Envault] skipped project', p.id, err)
        }
      }

      set({
        logins,
        notes,
        projects,
        shares: sharesRaw.map((s) => mapShare(s)),
        hydrated: true,
        busy: false,
      })
    } catch (err) {
      console.warn('[Envault] hydrate failed', err)
      set({ hydrated: true, busy: false })
    }
  },

  upsertLogin: async (input) => {
    await ensureVaultReady()
    const encrypt = useVaultStore.getState().encrypt
    const payload = await encrypt(
      JSON.stringify({
        username: input.secret.username,
        password: input.secret.password,
        notes: input.secret.notes,
        totpSecret: input.secret.totpSecret,
        passwordHistory: input.secret.passwordHistory ?? [],
      }),
    )

    const body = {
      type: 'login',
      name: input.name,
      domain: input.domain,
      description: input.description ?? null,
      username: input.secret.username,
      ciphertext: payload.ciphertext,
      iv: payload.iv,
      tags: [],
    }

    const saved = unwrap(
      input.id
        ? await api<ApiVaultItem | { data: ApiVaultItem }>(
            `/vault-items/${input.id}`,
            { method: 'PUT', body },
          )
        : await api<ApiVaultItem | { data: ApiVaultItem }>('/vault-items', {
            method: 'POST',
            body,
          }),
    )

    let login: LoginItem
    try {
      login = await mapLogin(saved)
    } catch {
      const now = new Date().toISOString()
      login = {
        id: saved.id,
        workspaceId: saved.workspace_id,
        kind: 'login',
        name: input.name,
        domain: input.domain,
        description: input.description,
        createdAt: saved.created_at ?? now,
        updatedAt: saved.updated_at ?? now,
        secret: {
          username: input.secret.username,
          password: input.secret.password,
          notes: input.secret.notes,
          totpSecret: input.secret.totpSecret,
          passwordHistory: input.secret.passwordHistory ?? [],
        },
      }
    }

    set((s) => ({
      logins: input.id
        ? s.logins.map((l) => (l.id === login.id ? login : l))
        : [login, ...s.logins.filter((l) => l.id !== login.id)],
    }))
    get().pushActivity(
      input.id ? `Updated login ${login.name}` : `Added login ${login.name}`,
      input.id ? 'updated' : 'added',
      login.id,
    )
    return login
  },

  deleteLogin: async (id) => {
    await api(`/vault-items/${id}`, { method: 'DELETE' })
    const item = get().logins.find((l) => l.id === id)
    set((s) => ({ logins: s.logins.filter((l) => l.id !== id) }))
    if (item) get().pushActivity(`Deleted login ${item.name}`, 'deleted', id)
  },

  upsertNote: async (input) => {
    await ensureVaultReady()
    const encrypt = useVaultStore.getState().encrypt
    const payload = await encrypt(
      JSON.stringify({ content: input.secret.content }),
    )
    const body = {
      type: noteTypeToApi(input.noteType),
      name: input.name,
      description: input.description ?? null,
      ciphertext: payload.ciphertext,
      iv: payload.iv,
      tags: input.tags ?? [],
    }
    const saved = unwrap(
      input.id
        ? await api<ApiVaultItem | { data: ApiVaultItem }>(
            `/vault-items/${input.id}`,
            { method: 'PUT', body },
          )
        : await api<ApiVaultItem | { data: ApiVaultItem }>('/vault-items', {
            method: 'POST',
            body,
          }),
    )

    let note: NoteItem
    try {
      note = await mapNote(saved)
    } catch {
      const now = new Date().toISOString()
      note = {
        id: saved.id,
        workspaceId: saved.workspace_id,
        kind: 'note',
        name: input.name,
        description: input.description,
        noteType: input.noteType,
        tags: input.tags ?? [],
        createdAt: saved.created_at ?? now,
        updatedAt: saved.updated_at ?? now,
        secret: { content: input.secret.content },
      }
    }

    set((s) => ({
      notes: input.id
        ? s.notes.map((n) => (n.id === note.id ? note : n))
        : [note, ...s.notes.filter((n) => n.id !== note.id)],
    }))
    get().pushActivity(
      input.id ? `Updated note ${note.name}` : `Saved note ${note.name}`,
      input.id ? 'updated' : 'added',
      note.id,
    )
    return note
  },

  deleteNote: async (id) => {
    await api(`/vault-items/${id}`, { method: 'DELETE' })
    const item = get().notes.find((n) => n.id === id)
    set((s) => ({ notes: s.notes.filter((n) => n.id !== id) }))
    if (item) get().pushActivity(`Deleted note ${item.name}`, 'deleted', id)
  },

  upsertProject: async (input) => {
    await ensureVaultReady()
    const saved = unwrap(
      input.id
        ? await api<ApiProject | { data: ApiProject }>(`/projects/${input.id}`, {
            method: 'PUT',
            body: {
              name: input.name,
              description: input.description ?? null,
            },
          })
        : await api<ApiProject | { data: ApiProject }>('/projects', {
            method: 'POST',
            body: {
              name: input.name,
              description: input.description ?? null,
            },
          }),
    )

    let project: ProjectItem
    try {
      const detailed = unwrap(
        await api<ApiProject | { data: ApiProject }>(`/projects/${saved.id}`),
      )
      project = await mapProject(detailed)
    } catch {
      const now = new Date().toISOString()
      project = {
        id: saved.id,
        workspaceId: saved.workspace_id,
        kind: 'project',
        name: input.name,
        description: input.description,
        solo: true,
        createdAt: saved.created_at ?? now,
        updatedAt: saved.updated_at ?? now,
        files: get().projects.find((p) => p.id === saved.id)?.files ?? [],
      }
    }

    set((s) => ({
      projects: input.id
        ? s.projects.map((p) => (p.id === project.id ? project : p))
        : [project, ...s.projects.filter((p) => p.id !== project.id)],
    }))
    get().pushActivity(
      input.id
        ? `Updated project ${project.name}`
        : `Created project ${project.name}`,
      input.id ? 'updated' : 'added',
      project.id,
    )
    return project
  },

  deleteProject: async (id) => {
    await api(`/projects/${id}`, { method: 'DELETE' })
    const item = get().projects.find((p) => p.id === id)
    set((s) => ({ projects: s.projects.filter((p) => p.id !== id) }))
    if (item) get().pushActivity(`Deleted project ${item.name}`, 'deleted', id)
  },

  addEnvVersion: async (projectId, filename, content) => {
    await ensureVaultReady()
    const encrypt = useVaultStore.getState().encrypt
    const payload = await encrypt(content)
    const project = get().projects.find((p) => p.id === projectId)
    const existing = project?.files.find((f) => f.filename === filename)

    if (existing) {
      await api(`/env-files/${existing.id}/versions`, {
        method: 'POST',
        body: { ciphertext: payload.ciphertext, iv: payload.iv },
      })
    } else {
      await api(`/projects/${projectId}/env-files`, {
        method: 'POST',
        body: {
          name: filename,
          ciphertext: payload.ciphertext,
          iv: payload.iv,
        },
      })
    }

    const detailed = unwrap(
      await api<ApiProject | { data: ApiProject }>(`/projects/${projectId}`),
    )
    const mapped = await mapProject(detailed)
    set((s) => ({
      projects: s.projects.map((p) => (p.id === projectId ? mapped : p)),
    }))
    get().pushActivity(`Saved ${filename}`, 'added', projectId)
    return mapped.files.find((f) => f.filename === filename)!
  },

  deleteEnvFile: async (projectId, fileId) => {
    await api(`/env-files/${fileId}`, { method: 'DELETE' })
    set((s) => ({
      projects: s.projects.map((p) =>
        p.id === projectId
          ? { ...p, files: p.files.filter((f) => f.id !== fileId) }
          : p,
      ),
    }))
  },

  createShare: async (input) => {
    // No secret code → generate a link key. Server stores it (encrypted) and
    // releases it only after the recipient verifies their email, so the email
    // link works without a #fragment.
    const linkKey = input.secretCode
      ? undefined
      : newId('frag').replace('frag_', '').slice(0, 24)
    const wrapPassword = input.secretCode || linkKey!
    const wrappedKey = await encryptSharePayload(
      wrapPassword,
      input.plaintext,
    )

    let shareableType: 'vault_item' | 'env_file_version' = 'vault_item'
    let shareableId = input.itemId

    if (input.itemKind === 'env') {
      shareableType = 'env_file_version'
      const project = get().projects.find((p) =>
        p.files.some((f) => f.id === input.itemId),
      )
      const file = project?.files.find((f) => f.id === input.itemId)
      const versionId = file?.versions[0]?.id
      if (!versionId) throw new Error('No env version to share')
      shareableId = versionId
    }

    const share = unwrap(
      await api<ApiShare | { data: ApiShare }>('/shares', {
        method: 'POST',
        body: {
          shareable_type: shareableType,
          shareable_id: shareableId,
          recipient_email: input.recipientEmail,
          wrapped_key: wrappedKey,
          has_secret_code: Boolean(input.secretCode),
          secret_code: input.secretCode || undefined,
          link_key: linkKey,
          expires_at: expiryToIso(input.expiry),
        },
      }),
    )

    const mapped = {
      ...mapShare(share, input.itemName),
      // Kept for optional manual copy of #fragment links; not required for email.
      fragmentKey: linkKey,
    }
    set((s) => ({ shares: [mapped, ...s.shares] }))
    get().pushActivity(
      `Shared ${input.itemName} → ${input.recipientEmail}`,
      'shared',
      input.itemId,
    )
    return mapped
  },

  revokeShare: async (id) => {
    await api(`/shares/${id}`, { method: 'DELETE' })
    set((s) => ({
      shares: s.shares.map((sh) =>
        sh.id === id ? { ...sh, status: 'revoked' as const } : sh,
      ),
    }))
    get().pushActivity('Revoked a share', 'revoked', id)
  },

  setAutofillExceptions: async (domains) => {
    set({ autofillExceptions: domains })
    await chrome.storage.local.set({ 'envault.autofillExceptions': domains })
  },
}))

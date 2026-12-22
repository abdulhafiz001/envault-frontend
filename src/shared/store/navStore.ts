import { create } from 'zustand'

export type AppRoute =
  | 'dashboard'
  | 'passwords'
  | 'password-detail'
  | 'password-new'
  | 'projects'
  | 'project-detail'
  | 'env-viewer'
  | 'notes'
  | 'note-detail'
  | 'note-new'
  | 'shares'
  | 'settings'

interface NavState {
  route: AppRoute
  selectedId: string | null
  secondaryId: string | null
  search: string
  commandOpen: boolean
  go: (route: AppRoute, selectedId?: string | null, secondaryId?: string | null) => void
  setSearch: (q: string) => void
  setCommandOpen: (open: boolean) => void
}

export const useNavStore = create<NavState>((set) => ({
  route: 'dashboard',
  selectedId: null,
  secondaryId: null,
  search: '',
  commandOpen: false,
  go: (route, selectedId = null, secondaryId = null) =>
    set({ route, selectedId, secondaryId }),
  setSearch: (search) => set({ search }),
  setCommandOpen: (commandOpen) => set({ commandOpen }),
}))

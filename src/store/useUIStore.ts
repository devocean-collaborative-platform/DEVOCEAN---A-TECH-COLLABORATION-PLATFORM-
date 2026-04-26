// ─────────────────────────────────────────────────────────────────────────────
// store/useUIStore.ts
// Modal states + loading states + filter/search states + toast queue
// ─────────────────────────────────────────────────────────────────────────────

import { create } from 'zustand'
import { devtools } from 'zustand/middleware'

// ─── Modal Registry ───────────────────────────────────────────────────────────

export type ModalId =
  | 'createWorkspace'
  | 'editProfile'
  | 'uploadProject'
  | 'sendCollabRequest'
  | 'viewCollabRequest'
  | 'deleteConfirm'
  | 'imageViewer'
  | 'shareProfile'
  | 'mobileMenu'
  | 'inviteMember'

export interface ModalPayload {
  createWorkspace: null
  editProfile: null
  uploadProject: null
  sendCollabRequest: { targetUserId: string; targetUserName: string }
  viewCollabRequest: { requestId: string }
  deleteConfirm: { entityId: string; entityType: string; label: string; onConfirm: () => void }
  imageViewer: { imageUrls: string[]; initialIndex: number }
  shareProfile: { username: string }
  mobileMenu: null
  inviteMember: { workspaceId: string }
}

// ─── Filter State (for Profession Browse page) ────────────────────────────────

export interface ProfessionFilters {
  domain: string | null
  subdomain: string | null
  status: string | null
  tier: 'free' | 'pro' | null
  isVerified: boolean
  searchQuery: string
  sortBy: 'relevance' | 'rating' | 'collabs' | 'recent'
}

// ─── Global Loading Keys ──────────────────────────────────────────────────────

export type LoadingKey =
  | 'sendCollabRequest'
  | 'acceptCollabRequest'
  | 'rejectCollabRequest'
  | 'updateProfile'
  | 'uploadProject'
  | 'createWorkspace'
  | 'sendMessage'
  | 'markNotificationsRead'
  | 'deleteProject'

// ─── Store State ──────────────────────────────────────────────────────────────

interface UIState {
  // Modals — track which modal is open and its payload
  activeModal: ModalId | null
  modalPayloads: Partial<{ [K in ModalId]: ModalPayload[K] }>

  // Global loading map (multiple loaders can run simultaneously)
  loadingKeys: Set<LoadingKey>

  // Profession Browse Filters
  professionFilters: ProfessionFilters

  // Global search (header bar)
  globalSearchQuery: string
  isSearchOpen: boolean

  // Sidebar / panel states
  isSidebarCollapsed: boolean
  isThreadPanelOpen: boolean

  // Theme (mirrors what CSS variable is active)
  theme: 'dark' | 'light'
}

// ─── Store Actions ────────────────────────────────────────────────────────────

interface UIActions {
  // Modals
  openModal: <K extends ModalId>(id: K, payload?: ModalPayload[K]) => void
  closeModal: () => void
  isModalOpen: (id: ModalId) => boolean
  getModalPayload: <K extends ModalId>(id: K) => ModalPayload[K] | undefined

  // Loading
  setLoading: (key: LoadingKey, value: boolean) => void
  isLoading: (key: LoadingKey) => boolean
  isAnyLoading: () => boolean

  // Profession Filters
  setProfessionFilter: <K extends keyof ProfessionFilters>(key: K, value: ProfessionFilters[K]) => void
  resetProfessionFilters: () => void
  setSearchQuery: (query: string) => void

  // Global Search
  setGlobalSearch: (query: string) => void
  toggleSearch: () => void
  closeSearch: () => void

  // Sidebar / panels
  setSidebarCollapsed: (collapsed: boolean) => void
  toggleSidebar: () => void
  setThreadPanelOpen: (open: boolean) => void
  toggleThreadPanel: () => void

  // Theme
  setTheme: (theme: 'dark' | 'light') => void
}

// ─── Default Filters ─────────────────────────────────────────────────────────

const defaultProfessionFilters: ProfessionFilters = {
  domain: null,
  subdomain: null,
  status: null,
  tier: null,
  isVerified: false,
  searchQuery: '',
  sortBy: 'relevance',
}

// ─── Store ────────────────────────────────────────────────────────────────────

export const useUIStore = create<UIState & UIActions>()(
  devtools(
    (set, get) => ({
      // ── Initial State ────────────────────────────────────────────────────────
      activeModal: null,
      modalPayloads: {},
      loadingKeys: new Set<LoadingKey>(),
      professionFilters: defaultProfessionFilters,
      globalSearchQuery: '',
      isSearchOpen: false,
      isSidebarCollapsed: false,
      isThreadPanelOpen: false,
      theme: 'dark',

      // ── Modal Actions ────────────────────────────────────────────────────────
      openModal: (id, payload) =>
        set(
          (state) => ({
            activeModal: id,
            modalPayloads: {
              ...state.modalPayloads,
              [id]: payload ?? null,
            },
          }),
          false,
          'ui/openModal',
        ),

      closeModal: () =>
        set({ activeModal: null }, false, 'ui/closeModal'),

      isModalOpen: (id) => get().activeModal === id,

      getModalPayload: <K extends ModalId>(id: K) =>
        get().modalPayloads[id] as ModalPayload[K] | undefined,

      // ── Loading Actions ───────────────────────────────────────────────────────
      setLoading: (key, value) =>
        set(
          (state) => {
            const next = new Set(state.loadingKeys)
            if (value) next.add(key)
            else next.delete(key)
            return { loadingKeys: next }
          },
          false,
          `ui/setLoading:${key}`,
        ),

      isLoading: (key) => get().loadingKeys.has(key),
      isAnyLoading: () => get().loadingKeys.size > 0,

      // ── Profession Filters ────────────────────────────────────────────────────
      setProfessionFilter: (key, value) =>
        set(
          (state) => ({
            professionFilters: { ...state.professionFilters, [key]: value },
          }),
          false,
          `ui/setProfessionFilter:${String(key)}`,
        ),

      resetProfessionFilters: () =>
        set(
          { professionFilters: defaultProfessionFilters },
          false,
          'ui/resetProfessionFilters',
        ),

      setSearchQuery: (searchQuery) =>
        set(
          (state) => ({
            professionFilters: { ...state.professionFilters, searchQuery },
          }),
          false,
          'ui/setSearchQuery',
        ),

      // ── Global Search ─────────────────────────────────────────────────────────
      setGlobalSearch: (globalSearchQuery) =>
        set({ globalSearchQuery }, false, 'ui/setGlobalSearch'),

      toggleSearch: () =>
        set(
          (state) => ({ isSearchOpen: !state.isSearchOpen }),
          false,
          'ui/toggleSearch',
        ),

      closeSearch: () =>
        set(
          { isSearchOpen: false, globalSearchQuery: '' },
          false,
          'ui/closeSearch',
        ),

      // ── Sidebar / Panels ──────────────────────────────────────────────────────
      setSidebarCollapsed: (isSidebarCollapsed) =>
        set({ isSidebarCollapsed }, false, 'ui/setSidebarCollapsed'),

      toggleSidebar: () =>
        set(
          (state) => ({ isSidebarCollapsed: !state.isSidebarCollapsed }),
          false,
          'ui/toggleSidebar',
        ),

      setThreadPanelOpen: (isThreadPanelOpen) =>
        set({ isThreadPanelOpen }, false, 'ui/setThreadPanelOpen'),

      toggleThreadPanel: () =>
        set(
          (state) => ({ isThreadPanelOpen: !state.isThreadPanelOpen }),
          false,
          'ui/toggleThreadPanel',
        ),

      // ── Theme ─────────────────────────────────────────────────────────────────
      setTheme: (theme) => set({ theme }, false, 'ui/setTheme'),
    }),
    { name: 'UIStore' },
  ),
)


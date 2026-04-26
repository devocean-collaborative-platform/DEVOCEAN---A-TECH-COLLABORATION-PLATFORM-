// ─────────────────────────────────────────────────────────────────────────────
// store/index.ts
// Barrel export — import any store from '@/store'
// ─────────────────────────────────────────────────────────────────────────────

export { useUserStore } from './useUserStore'
export type { AuthStatus } from './useUserStore'

export { useNotificationStore } from './useNotificationStore'

export { useTeamStore } from './useTeamStore'

export { useUIStore } from './useUIStore'
export type { ModalId, ModalPayload, ProfessionFilters, LoadingKey } from './useUIStore'

export { useCollabStore } from './useCollabStore'


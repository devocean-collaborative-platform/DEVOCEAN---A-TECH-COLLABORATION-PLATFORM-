// ─────────────────────────────────────────────────────────────────────────────
// lib/realtime/index.ts
// Barrel export — import any realtime hook from '@/lib/realtime'
// ─────────────────────────────────────────────────────────────────────────────

export { useNotifications } from './useNotifications'

export { useTeamChat } from './useTeamChat'

export { useTeamMembers } from './useTeamMembers'

export { useLegalDocs } from './useLegalDocs'

export { useProjectLikes } from './useProjectLikes'

export { useOpinionLikes } from './useOpinionLikes'
export type { OpinionCounters } from './useOpinionLikes'

export { usePollsEvents } from './usePollsEvents'



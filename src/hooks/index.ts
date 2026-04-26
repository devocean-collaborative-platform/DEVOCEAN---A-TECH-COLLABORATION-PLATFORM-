// ─────────────────────────────────────────────────────────────────────────────
// hooks/index.ts
// Barrel export — import any hook from '@/hooks'
// ─────────────────────────────────────────────────────────────────────────────

export { useAuth } from './useAuth'
export type { UseAuthReturn } from './useAuth'

export { useDebounce } from './useDebounce'

export { useOptimisticLike } from './useOptimisticLike'

export { useSearch } from './useSearch'
export type {
  SearchResult,
  SearchEntityType,
  UserSearchResult,
  ProjectSearchResult,
  OpinionSearchResult,
} from './useSearch'


// ─────────────────────────────────────────────────────────────────────────────
// api.types.ts
// Generic wrapper types for standardizing API responses
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Standard successful API response wrapper.
 * E.g., ApiResponse<{ user: User }>
 */
export type ApiResponse<T> = {
  data: T
  error?: never
  message?: string
}

/**
 * Standard error API response wrapper.
 * E.g. { error: "Not found", statusCode: 404 }
 */
export type ApiErrorResponse = {
  data?: never
  error: string
  message?: string
  issues?: unknown // Validation issues from Zod format
}

/**
 * Union type for strict fetch returns
 */
export type ApiResult<T> = ApiResponse<T> | ApiErrorResponse

/**
 * Generic Pagination metadata returned by lists/feeds
 */
export interface PaginationMeta {
  totalCount: number
  limit: number
  offset: number
  hasMore: boolean
}

/**
 * Paginated successful response wrapper
 * E.g., ApiPaginatedResponse<{ projects: Project[] }>
 */
export type ApiPaginatedResponse<T> = {
  data: T
  meta: PaginationMeta
  error?: never
}

export type PaginatedApiResult<T> = ApiPaginatedResponse<T> | ApiErrorResponse

// Re-export common types for easier importing across the app
export * from './user.types'
export * from './project.types'
export * from './workspace.types'
export * from './collaboration.types'
export * from './message.types'
export * from './opinion.types'
export * from './notification.types'


// ─────────────────────────────────────────────────────────────────────────────
// hooks/useSearch.ts
//
// Unified search hook with 300ms debounce → /api/search.
//
// Features:
//  - 300ms debounce on the input query (via useDebounce)
//  - Aborts in-flight requests when the query changes (AbortController)
//  - Tracks loading/error state
//  - Supports an optional `type` filter to scope search to a specific entity
//  - Returns typed results discriminated by entity type
//  - Minimum query length guard (2 chars) to avoid noisy API calls
// ─────────────────────────────────────────────────────────────────────────────

'use client'

import { useState, useEffect, useRef, useCallback } from 'react'
import { useDebounce } from './useDebounce'

// ─── Search Result Types ──────────────────────────────────────────────────────

export interface UserSearchResult {
  type: 'user'
  id: string
  full_name: string
  username: string
  avatar_url: string | null
  primary_domain: string | null
  tagline: string | null
  is_verified: boolean
  is_active: boolean
  collab_count: number
  overall_rating: number
}

export interface ProjectSearchResult {
  type: 'project'
  id: string
  title: string
  description: string
  tech_domain: string
  project_type: string
  image_url: string | null
  live_url: string | null
  github_url: string | null
  view_count: number
  likes_count: number
  created_at: string
  project_tech_stack: { tech: string }[]
  user_id: string
  creator: {
    id: string
    full_name: string
    avatar_url: string | null
    primary_domain: string
    is_verified: boolean
    collab_count: number
  }
}

export interface OpinionSearchResult {
  type: 'opinion'
  id: string
  body: string
  title: string | null
  user_id: string
  user_name: string
  created_at: string
}

export type SearchResult = UserSearchResult | ProjectSearchResult | OpinionSearchResult

// ─── Search Entity Filter ─────────────────────────────────────────────────────

export type SearchEntityType = 'all' | 'users' | 'projects' | 'opinions'

// ─── API Response shape ───────────────────────────────────────────────────────

interface SearchApiResponse {
  data: {
    results: SearchResult[]
    totalCount: number
    query: string
  }
}

// ─── Hook Options ─────────────────────────────────────────────────────────────

interface UseSearchOptions {
  /**
   * The search entity type filter. Defaults to 'all'.
   * Maps to the `type` query param on /api/search.
   */
  type?: SearchEntityType
  /**
   * Minimum query length before firing a request. Defaults to 2.
   * Prevents noisy calls for single-character or empty queries.
   */
  minLength?: number
  /**
   * Debounce delay in ms. Defaults to 300.
   */
  debounceMs?: number
  /**
   * Maximum number of results to fetch. Defaults to 10.
   */
  limit?: number
  /**
   * Optional tech_domain filter.
   */
  domain?: string
}

// ─── Return Type ──────────────────────────────────────────────────────────────

interface UseSearchReturn {
  /** The current raw (non-debounced) query string. */
  query: string
  /** Update the query — triggers debounced fetch. */
  setQuery: (q: string) => void
  /** Search results from the last successful API response. */
  results: SearchResult[]
  /** Total result count from server (may be > results.length due to limit). */
  totalCount: number
  /** True while a fetch is in-flight. */
  isLoading: boolean
  /** Error message from the last failed request, else null. */
  error: string | null
  /** True when query is empty or below minLength — no search is active. */
  isEmpty: boolean
  /** Clear the query and results. */
  clear: () => void
  /** Typed result accessors. */
  users: UserSearchResult[]
  projects: ProjectSearchResult[]
  opinions: OpinionSearchResult[]
}

// ─── Hook ─────────────────────────────────────────────────────────────────────

const MIN_LENGTH_DEFAULT = 2
const DEBOUNCE_DEFAULT = 300
const LIMIT_DEFAULT = 10

export function useSearch({
  type = 'all',
  minLength = MIN_LENGTH_DEFAULT,
  debounceMs = DEBOUNCE_DEFAULT,
  limit = LIMIT_DEFAULT,
  domain,
}: UseSearchOptions = {}): UseSearchReturn {
  const [query, setQuery] = useState<string>('')
  const [results, setResults] = useState<SearchResult[]>([])
  const [totalCount, setTotalCount] = useState<number>(0)
  const [isLoading, setIsLoading] = useState<boolean>(false)
  const [error, setError] = useState<string | null>(null)

  // Debounce the query — the actual fetch fires on debouncedQuery changes
  const debouncedQuery = useDebounce(query, debounceMs)

  // AbortController ref: cancel previous request when query changes
  const abortControllerRef = useRef<AbortController | null>(null)

  // ── Search Executor ─────────────────────────────────────────────────────────
  const executeSearch = useCallback(async (q: string): Promise<void> => {
    // Abort any previous in-flight request
    if (abortControllerRef.current) {
      abortControllerRef.current.abort()
    }

    // Create a fresh abort controller for this request
    const controller = new AbortController()
    abortControllerRef.current = controller

    setIsLoading(true)
    setError(null)

    try {
      const params = new URLSearchParams({
        q,
        type,
        limit: String(limit),
      })
      if (domain) params.append('domain', domain)

      const response = await fetch(`/api/search?${params.toString()}`, {
        method: 'GET',
        credentials: 'include',
        signal: controller.signal,
        headers: { 'Content-Type': 'application/json' },
      })

      if (!response.ok) {
        const body = (await response.json().catch(() => ({}))) as { error?: string }
        throw new Error(body.error ?? `Search failed: ${response.status}`)
      }

      const data = (await response.json()) as SearchApiResponse
      setResults(data.data.results)
      setTotalCount(data.data.totalCount)
    } catch (err) {
      // AbortError is not a real error — it means we cancelled the request
      if (err instanceof DOMException && err.name === 'AbortError') return

      const message = err instanceof Error ? err.message : 'Search failed'
      setError(message)
      setResults([])
      setTotalCount(0)
    } finally {
      // Only clear loading if this controller wasn't already aborted
      if (!controller.signal.aborted) {
        setIsLoading(false)
      }
    }
  }, [type, limit])

  // ── Effect: fire search on debounced query change ───────────────────────────
  useEffect(() => {
    const trimmed = debouncedQuery.trim()

    if (trimmed.length < minLength) {
      // Clear results if query is too short
      setResults([])
      setTotalCount(0)
      setError(null)
      setIsLoading(false)

      // Abort any pending request
      if (abortControllerRef.current) {
        abortControllerRef.current.abort()
        abortControllerRef.current = null
      }
      return
    }

    void executeSearch(trimmed)
  }, [debouncedQuery, minLength, executeSearch])

  // ── Cleanup on unmount ──────────────────────────────────────────────────────
  useEffect(() => {
    return () => {
      if (abortControllerRef.current) {
        abortControllerRef.current.abort()
      }
    }
  }, [])

  // ── Clear helper ────────────────────────────────────────────────────────────
  const clear = useCallback((): void => {
    setQuery('')
    setResults([])
    setTotalCount(0)
    setError(null)
    setIsLoading(false)
    if (abortControllerRef.current) {
      abortControllerRef.current.abort()
      abortControllerRef.current = null
    }
  }, [])

  // ── Typed result accessors ──────────────────────────────────────────────────
  const users = results.filter(
    (r): r is UserSearchResult => r.type === 'user',
  )
  const projects = results.filter(
    (r): r is ProjectSearchResult => r.type === 'project',
  )
  const opinions = results.filter(
    (r): r is OpinionSearchResult => r.type === 'opinion',
  )

  return {
    query,
    setQuery,
    results,
    totalCount,
    isLoading,
    error,
    isEmpty: debouncedQuery.trim().length < minLength,
    clear,
    users,
    projects,
    opinions,
  }
}


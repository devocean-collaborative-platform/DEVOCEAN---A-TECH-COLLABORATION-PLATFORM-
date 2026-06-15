// ─────────────────────────────────────────────────────────────────────────────
// hooks/useAuth.ts
//
// Combines Clerk's useUser() / useAuth() with the Zustand useUserStore.
//
// Responsibilities:
//  1. Watch Clerk's auth state and keep useUserStore in sync
//  2. On sign-in: fetch the full FullUserProfile from /api/profile/me
//     and hydrate the store (profile, skills, tech_stack, etc.)
//  3. On sign-out: clear the store
//  4. Expose a typed, unified auth object to consuming components
//
// This hook is the SINGLE PLACE that bridges Clerk ↔ Supabase ↔ Zustand.
// Mount it once in the root layout's client wrapper.
// ─────────────────────────────────────────────────────────────────────────────

'use client'

import { useEffect, useRef, useCallback } from 'react'
import { useUser, useAuth as useClerkAuth } from '@clerk/nextjs'
import { useUserStore } from '@/store/useUserStore'
import type { FullUserProfile } from '@/types/user.types'
import type { AuthStatus } from '@/store/useUserStore'

// ─── Return Type ──────────────────────────────────────────────────────────────

export interface UseAuthReturn {
  /** Current auth status: 'loading' | 'authenticated' | 'unauthenticated' */
  authStatus: AuthStatus
  /** Clerk user ID (string) or null if unauthenticated */
  clerkId: string | null
  /** Supabase profile UUID — available after profile is loaded */
  userId: string | null
  /** The full hydrated user profile from Supabase */
  profile: FullUserProfile | null
  /** True while the initial profile fetch is in-flight */
  isProfileLoading: boolean
  /** Error message if profile fetch failed, else null */
  profileError: string | null
  /** Whether the user has completed onboarding */
  isOnboarded: boolean
  /** Force a profile refresh (e.g. after editing profile) */
  refetchProfile: () => Promise<void>
}

// ─── Hook ─────────────────────────────────────────────────────────────────────

export function useAuth(): UseAuthReturn {
  const { user: clerkUser, isLoaded: isClerkLoaded } = useUser()
  const { userId: clerkId, isSignedIn } = useClerkAuth()

  const {
    authStatus,
    profile,
    isProfileLoading,
    profileError,
    clerkId: storedClerkId,
    setAuthStatus,
    setClerkId,
    setProfile,
    setProfileLoading,
    setProfileError,
    clearProfile,
    resetProfile,
    isOnboarded,
    setAdminStatus,
    setHasFetchedProfile,
  } = useUserStore()

  // Track whether we are currently fetching to avoid concurrent fetches
  const isFetchingRef = useRef(false)
  // Track the last fetched clerkId to avoid duplicate fetches on re-renders
  const lastFetchedClerkIdRef = useRef<string | null>(null)

  // ── Profile Fetcher ────────────────────────────────────────────────────────
  const fetchProfile = useCallback(async (cid: string, force = false): Promise<void> => {
    // Guard: skip if already fetching, or same user profile already loaded
    if (!force && isFetchingRef.current) return
    if (!force && lastFetchedClerkIdRef.current === cid && profile !== null) return

    isFetchingRef.current = true
    setProfileLoading(true)
    setProfileError(null)

    try {
      const [profileRes, adminRes] = await Promise.all([
        fetch(`/api/users/me?t=${Date.now()}`, {
          method: 'GET',
          credentials: 'include',
          headers: { 
            'Content-Type': 'application/json',
            'Cache-Control': 'no-cache, no-store, must-revalidate',
            'Pragma': 'no-cache'
          },
          cache: 'no-store'
        }),
        fetch('/api/admin/check', { cache: 'no-store' })
      ])

      if (!profileRes.ok) {
        const body = (await profileRes.json().catch(() => ({}))) as { error?: string }
        throw new Error(body.error ?? `Profile fetch failed: ${profileRes.status}`)
      }

      const profileData = (await profileRes.json()) as { data: FullUserProfile | null }
      if (profileData.data) {
        setProfile(profileData.data)
      }

      if (adminRes.ok) {
        const adminData = await adminRes.json()
        setAdminStatus(adminData.isAdmin, adminData.level)
      }
      // If data.data is null (new user, webhook not fired yet), leave profile
      // as null — the component loading state handles this gracefully.
      setAuthStatus('authenticated')
      lastFetchedClerkIdRef.current = cid
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to load profile'
      setProfileError(message)
      // Auth state stays 'authenticated' since Clerk confirmed it —
      // profile load failure is a non-fatal degraded state
      setAuthStatus('authenticated')
    } finally {
      setProfileLoading(false)
      setHasFetchedProfile(true)
      isFetchingRef.current = false
    }
  }, [profile, setAuthStatus, setProfile, setProfileLoading, setProfileError, setAdminStatus, setHasFetchedProfile])

  // ── Sync Clerk → Store ─────────────────────────────────────────────────────
  useEffect(() => {
    // Clerk hasn't initialized yet
    if (!isClerkLoaded) {
      setAuthStatus('loading')
      return
    }

    if (isSignedIn && clerkId) {
      if (storedClerkId && storedClerkId !== clerkId) {
        // We switched users! Reset the profile first.
        resetProfile()
      }
      setClerkId(clerkId)

      // FIX: Only fetch if we haven't successfully fetched for THIS clerkId yet.
      // This prevents the infinite loop when a profile is null (new user).
      if (lastFetchedClerkIdRef.current !== clerkId) {
        void fetchProfile(clerkId)
      } else if (profile !== null) {
        // Profile already in store from previous fetch or persist
        setAuthStatus('authenticated')
      } else {
        // We've already tried fetching for this clerkId and got null (new user state)
        // or it's still loading. We stay in 'authenticated' status but with null profile.
        setAuthStatus('authenticated')
      }
    } else {
      // Signed out
      clearProfile()
      lastFetchedClerkIdRef.current = null
      isFetchingRef.current = false
    }
  }, [
    isClerkLoaded,
    isSignedIn,
    clerkId,
    profile,
    fetchProfile,
    setAuthStatus,
    setClerkId,
    clearProfile,
  ])

  // ── Public refetch ─────────────────────────────────────────────────────────
  const refetchProfile = useCallback(async (): Promise<void> => {
    if (!clerkId) return
    // Reset the guard so fetchProfile actually runs
    lastFetchedClerkIdRef.current = null
    await fetchProfile(clerkId, true)
  }, [clerkId, fetchProfile])

  return {
    authStatus,
    clerkId: storedClerkId,
    userId: profile?.id ?? null,
    profile,
    isProfileLoading,
    profileError,
    isOnboarded: isOnboarded(),
    refetchProfile,
  }
}


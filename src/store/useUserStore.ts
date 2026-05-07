// ─────────────────────────────────────────────────────────────────────────────
// store/useUserStore.ts
// Current user profile + auth state
// ─────────────────────────────────────────────────────────────────────────────

import { create } from 'zustand'
import { devtools, persist } from 'zustand/middleware'
import type {
  FullUserProfile,
  PlatformSettings,
  UserSkill,
  UserTechStack,
  UserExperience,
  UserEducation,
  UserCertificate,
  OpenSourceContribution,
} from '@/types/user.types'

// ─── Auth Status ──────────────────────────────────────────────────────────────

export type AuthStatus = 'loading' | 'authenticated' | 'unauthenticated'

// ─── Store State ──────────────────────────────────────────────────────────────

interface UserState {
  // Auth
  authStatus: AuthStatus
  clerkId: string | null

  // Profile
  profile: FullUserProfile | null
  isAdmin: boolean
  adminLevel: string | null

  // Granular sub-sections (for partial updates without re-fetching everything)
  skills: UserSkill[]
  techStack: UserTechStack[]
  experience: UserExperience[]
  education: UserEducation[]
  certificates: UserCertificate[]
  openSource: OpenSourceContribution[]
  settings: PlatformSettings | null

  // UI
  isProfileLoading: boolean
  profileError: string | null
  hasFetchedProfile: boolean
}

// ─── Store Actions ────────────────────────────────────────────────────────────

interface UserActions {
  // Auth
  setAuthStatus: (status: AuthStatus) => void
  setClerkId: (clerkId: string | null) => void
  setAdminStatus: (isAdmin: boolean, level: string | null) => void

  // Profile
  setProfile: (profile: FullUserProfile) => void
  updateProfile: (partial: Partial<FullUserProfile>) => void
  clearProfile: () => void
  resetProfile: () => void

  // Granular setters
  setSkills: (skills: UserSkill[]) => void
  setTechStack: (techStack: UserTechStack[]) => void
  setExperience: (experience: UserExperience[]) => void
  setEducation: (education: UserEducation[]) => void
  setCertificates: (certificates: UserCertificate[]) => void
  setOpenSource: (openSource: OpenSourceContribution[]) => void
  setSettings: (settings: PlatformSettings) => void
  updateSettings: (partial: Partial<PlatformSettings>) => void

  // UI
  setProfileLoading: (loading: boolean) => void
  setProfileError: (error: string | null) => void
  setHasFetchedProfile: (hasFetched: boolean) => void

  // Computed helpers
  isAuthenticated: () => boolean
  isOnboarded: () => boolean
}

// ─── Store ────────────────────────────────────────────────────────────────────

export const useUserStore = create<UserState & UserActions>()(
  devtools(
    persist(
      (set, get) => ({
        // ── Initial State ──────────────────────────────────────────────────────
        authStatus: 'loading',
        clerkId: null,
        profile: null,
        isAdmin: false,
        adminLevel: null,
        skills: [],
        techStack: [],
        experience: [],
        education: [],
        certificates: [],
        openSource: [],
        settings: null,
        isProfileLoading: false,
        profileError: null,
        hasFetchedProfile: false,

        // ── Auth Actions ───────────────────────────────────────────────────────
        setAuthStatus: (status) => set({ authStatus: status }, false, 'user/setAuthStatus'),
        setClerkId: (clerkId) => set({ clerkId }, false, 'user/setClerkId'),
        setAdminStatus: (isAdmin, adminLevel) => set({ isAdmin, adminLevel }, false, 'user/setAdminStatus'),

        // ── Profile Actions ────────────────────────────────────────────────────
        setProfile: (profile) =>
          set(
            {
              profile,
              skills: profile.skills ?? [],
              techStack: profile.tech_stack ?? [],
              experience: profile.experience ?? [],
              education: profile.education ?? [],
              certificates: profile.certificates ?? [],
              openSource: profile.open_source ?? [],
              settings: profile.settings ?? null,
            },
            false,
            'user/setProfile',
          ),

        updateProfile: (partial) =>
          set(
            (state) => ({
              profile: state.profile ? { ...state.profile, ...partial } : null,
            }),
            false,
            'user/updateProfile',
          ),

        clearProfile: () =>
          set(
            {
              profile: null,
              clerkId: null,
              authStatus: 'unauthenticated',
              skills: [],
              techStack: [],
              experience: [],
              education: [],
              certificates: [],
              openSource: [],
              settings: null,
              hasFetchedProfile: false,
            },
            false,
            'user/clearProfile',
          ),

        // Reset only the profile (force re-fetch) without logging out.
        // Use after onboarding or role changes to get fresh server data.
        resetProfile: () =>
          set(
            { profile: null, hasFetchedProfile: false },
            false,
            'user/resetProfile',
          ),

        // ── Granular Setters ───────────────────────────────────────────────────
        setSkills: (skills) => set({ skills }, false, 'user/setSkills'),
        setTechStack: (techStack) => set({ techStack }, false, 'user/setTechStack'),
        setExperience: (experience) => set({ experience }, false, 'user/setExperience'),
        setEducation: (education) => set({ education }, false, 'user/setEducation'),
        setCertificates: (certificates) => set({ certificates }, false, 'user/setCertificates'),
        setOpenSource: (openSource) => set({ openSource }, false, 'user/setOpenSource'),
        setSettings: (settings) => set({ settings }, false, 'user/setSettings'),
        updateSettings: (partial) =>
          set(
            (state) => ({
              settings: state.settings ? { ...state.settings, ...partial } : null,
            }),
            false,
            'user/updateSettings',
          ),

        // ── UI Actions ─────────────────────────────────────────────────────────
        setProfileLoading: (isProfileLoading) =>
          set({ isProfileLoading }, false, 'user/setProfileLoading'),
        setProfileError: (profileError) =>
          set({ profileError }, false, 'user/setProfileError'),
        setHasFetchedProfile: (hasFetchedProfile) =>
          set({ hasFetchedProfile }, false, 'user/setHasFetchedProfile'),

        // ── Computed ───────────────────────────────────────────────────────────
        isAuthenticated: () => get().authStatus === 'authenticated',
        isOnboarded: () => get().profile?.onboarding_done === true,
      }),
      {
        name: 'DEVOCEAN-user-store',
        // Only persist auth state and profile; not loading/error UI state
        partialize: (state) => ({
          authStatus: state.authStatus,
          clerkId: state.clerkId,
          profile: state.profile,
          isAdmin: state.isAdmin,
          adminLevel: state.adminLevel,
        }),
      },
    ),
    { name: 'UserStore' },
  ),
)


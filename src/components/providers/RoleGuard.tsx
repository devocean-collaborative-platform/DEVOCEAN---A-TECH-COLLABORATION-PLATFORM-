"use client";

import { useUser, useAuth as useClerkAuth } from "@clerk/nextjs";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { useUserStore } from "@/store/useUserStore";

interface RoleGuardProps {
  children: React.ReactNode;
  allowedRole: ("developer" | "client" | "admin") | ("developer" | "client" | "admin")[];
  redirectTo: string;
}

export function RoleGuard({ children, allowedRole, redirectTo }: RoleGuardProps) {
  const { user, isLoaded } = useUser();
  const { isSignedIn } = useClerkAuth();
  const { profile, isProfileLoading, hasFetchedProfile } = useUserStore();
  const router = useRouter();

  // Prefer store profile role, fallback to clerk metadata
  const userRole = profile?.user_role || (user?.publicMetadata?.role as string | undefined);
  const isOnboarded = profile?.onboarding_done === true;

  const isAllowed = (Array.isArray(allowedRole)
    ? allowedRole.includes(userRole as any)
    : userRole === allowedRole) && isOnboarded;

  // Still loading: Clerk not ready, profile fetch in-flight, or signed in but
  // profile hasn't arrived yet. Don't make any access decision until we know
  // the actual profile — otherwise users get wrongly redirected to onboarding.
  // Still loading: Clerk not ready, profile fetch in-flight, or we haven't
  // successfully synchronized with the server yet in this session.
  // We MUST wait for hasFetchedProfile even if a stale profile is in the store,
  // otherwise users get wrongly redirected based on old persisted data.
  const isStillLoading =
    !isLoaded ||
    isProfileLoading ||
    !hasFetchedProfile;

  useEffect(() => {
    // Only redirect once we have verified the fresh state from the server
    if (!isStillLoading && isSignedIn) {
      if (!isOnboarded) {
        // ── CRITICAL: Safety Buffer ──
        // If the store thinks we aren't onboarded, wait a tiny bit to see if 
        // a late-arriving profile fetch corrects it. This prevents the "bounce"
        // effect on mobile devices with slow network hydration.
        const timer = setTimeout(() => {
          // Re-check state inside the timer
          const currentProfile = useUserStore.getState().profile;
          if (currentProfile && !currentProfile.onboarding_done) {
            console.log('[RoleGuard] Final check: Not onboarded, redirecting to /onboarding');
            router.replace('/onboarding');
          }
        }, 1200); // Increased buffer to 1.2s for slow mobile networks
        return () => clearTimeout(timer);
      } else if (userRole && !isAllowed) {
        console.log('[RoleGuard] Role not allowed (UserRole:', userRole, '), redirecting to:', redirectTo);
        // Only redirect if the current path isn't already the redirect target to avoid loops
        if (typeof window !== 'undefined' && window.location.pathname !== redirectTo) {
          router.replace(redirectTo);
        }
      }
    }
  }, [isStillLoading, isSignedIn, userRole, isAllowed, isOnboarded, redirectTo, router]);

  // Show spinner while: Clerk loading, profile fetching, or role not yet known
  if (isStillLoading || (isSignedIn && !profile)) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#0A0A0A]">
        <div className="w-8 h-8 border-4 border-brand-purple border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  // Role determined — not allowed, redirect already triggered above
  if (!isAllowed) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#0A0A0A]">
        <div className="w-8 h-8 border-4 border-brand-purple border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return <>{children}</>;
}

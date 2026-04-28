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
  const { profile, isProfileLoading } = useUserStore();
  const router = useRouter();

  // Prefer store profile role, fallback to clerk metadata
  const userRole = profile?.user_role || (user?.publicMetadata?.role as string | undefined);
  const isOnboarded = profile?.onboarding_done === true;

  const isAllowed = (Array.isArray(allowedRole)
    ? allowedRole.includes(userRole as any)
    : userRole === allowedRole) && isOnboarded;

  // Still loading: Clerk not ready, profile fetch in-flight, or signed in but
  // profile hasn't arrived yet. Don't make any access decision until we know
  // the actual role — otherwise clients get wrongly redirected away.
  const isStillLoading =
    !isLoaded ||
    isProfileLoading ||
    (isSignedIn && profile === null && !user?.publicMetadata?.role);

  useEffect(() => {
    // Only redirect once we know the real role and it's not allowed
    if (!isStillLoading) {
      if (!isOnboarded) {
        router.replace('/onboarding');
      } else if (userRole && !isAllowed) {
        router.replace(redirectTo);
      }
    }
  }, [isStillLoading, userRole, isAllowed, isOnboarded, redirectTo, router]);

  // Show spinner while: Clerk loading, profile fetching, or role not yet known
  if (isStillLoading || !userRole) {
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

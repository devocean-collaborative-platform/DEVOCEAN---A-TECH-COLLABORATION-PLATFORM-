"use client";

import { useUser } from "@clerk/nextjs";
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
  const { profile } = useUserStore();
  const router = useRouter();

  // Prefer store profile role, fallback to clerk metadata
  const userRole = profile?.user_role || (user?.publicMetadata?.role as string);

  const isAllowed = Array.isArray(allowedRole) 
    ? allowedRole.includes(userRole as any)
    : userRole === allowedRole;

  useEffect(() => {
    if (isLoaded && userRole && !isAllowed) {
      router.replace(redirectTo);
    }
  }, [isLoaded, userRole, isAllowed, redirectTo, router]);

  if (!isLoaded || (userRole && !isAllowed)) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#0A0A0A]">
        <div className="w-8 h-8 border-4 border-brand-purple border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return <>{children}</>;
}

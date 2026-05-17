'use client';

import React from 'react';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { usePathname } from 'next/navigation';

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const isOnboarding = pathname === '/onboarding';

  return (
    <div 
      suppressHydrationWarning 
      className={`flex min-h-screen items-center justify-center relative overflow-hidden transition-all duration-300 ${
        isOnboarding ? 'bg-[#000000]' : 'bg-[#050508]'
      }`}
    >
      {/* Back to Home Button - Hidden on Desktop for Onboarding, shown on Mobile */}
      <Link 
        href="/"
        className={`absolute top-6 left-6 sm:top-8 sm:left-8 z-50 flex items-center gap-2 text-white/50 hover:text-white transition-colors text-xs sm:text-sm font-medium ${
          isOnboarding ? 'block md:hidden' : 'flex'
        }`}
      >
        <ArrowLeft className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
        Home
      </Link>

      {/* Background Smoky Glow - Only render if NOT on onboarding page */}
      {!isOnboarding && (
        <>
          <div className="absolute top-[-10%] left-[10%] w-[600px] h-[600px] bg-[#00D4FF]/40 rounded-full blur-[180px] mix-blend-screen pointer-events-none" />
          <div className="absolute bottom-[-10%] right-[10%] w-[700px] h-[700px] bg-[#FFFFFF]/30 rounded-full blur-[200px] mix-blend-screen pointer-events-none" />
          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[800px] h-[500px] bg-[#3B82F6]/30 rounded-[100%] blur-[250px] mix-blend-screen pointer-events-none" />
          
          {/* Dark overlay for better text readability */}
          <div className="absolute inset-0 bg-black/20 pointer-events-none" />
        </>
      )}
      
      {/* Main content wrapper - Much wider on onboarding */}
      <div 
        className={`relative z-10 w-full px-4 sm:px-6 transition-all duration-300 ${
          isOnboarding ? 'max-w-4xl md:max-w-5xl py-4 sm:py-6 md:py-8' : 'max-w-md'
        }`}
      >
        {children}
      </div>
    </div>
  );
}

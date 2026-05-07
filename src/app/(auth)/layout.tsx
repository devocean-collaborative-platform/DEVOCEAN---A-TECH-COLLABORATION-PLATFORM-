import React from 'react';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div suppressHydrationWarning className="flex min-h-screen items-center justify-center bg-[#050508] relative overflow-hidden">
      {/* Back to Home Button */}
      <Link 
        href="/"
        className="absolute top-8 left-8 z-50 flex items-center gap-2 text-white/50 hover:text-white transition-colors text-sm font-medium"
      >
        <ArrowLeft className="w-4 h-4" />
        Home
      </Link>

      {/* Background Smoky Glow */}
      <div className="absolute top-[-10%] left-[10%] w-[600px] h-[600px] bg-[#00D4FF]/40 rounded-full blur-[180px] mix-blend-screen pointer-events-none" />
      <div className="absolute bottom-[-10%] right-[10%] w-[700px] h-[700px] bg-[#FFFFFF]/30 rounded-full blur-[200px] mix-blend-screen pointer-events-none" />
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[800px] h-[500px] bg-[#3B82F6]/30 rounded-[100%] blur-[250px] mix-blend-screen pointer-events-none" />
      
      {/* Dark overlay for better text readability */}
      <div className="absolute inset-0 bg-black/20 pointer-events-none" />
      
      <div className="relative z-10 w-full max-w-md px-6">
        {children}
      </div>
    </div>
  );
}

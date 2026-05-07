"use client";

import React from "react";
import Link from "next/link";
import { ArrowLeft, Home } from "lucide-react";
import { AnimatedIcon } from "@/components/ui/AnimatedIcon";

export default function NotFound() {
  return (
    <div className="min-h-screen bg-black flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(123,47,255,0.08),transparent_70%)] pointer-events-none" />
      
      <div className="relative max-w-md w-full text-center space-y-8">
        {/* Premium Animated Icon */}
        <div className="flex justify-center">
          <div className="w-40 h-40 rounded-full bg-brand-purple/5 border border-brand-purple/10 flex items-center justify-center shadow-glow-purple/20">
            <AnimatedIcon 
              src="https://cdn.lordicon.com/msetysmi.json" 
              size={120} 
              colors="primary:#8B5CF6,secondary:#8B5CF6" 
              trigger="loop" 
            />
          </div>
        </div>

        <div className="space-y-4">
          <h1 className="font-lexend font-bold text-[42px] text-white tracking-tight leading-none">
            404
          </h1>
          <h2 className="font-lexend font-semibold text-[20px] text-brand-purple">
            Lost in the Ocean?
          </h2>
          <p className="font-mona text-[15px] text-[#A0A0A0] leading-relaxed px-4">
            The page you are looking for might have moved or doesn't exist. Let's get you back to the safe harbor.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row items-center justify-center gap-4 pt-4">
          <Link 
            href="/"
            className="w-full sm:w-auto px-8 py-3.5 rounded-xl bg-brand-purple hover:bg-brand-purple/90 text-white font-lexend font-bold text-[15px] flex items-center justify-center gap-2 transition-all transform hover:scale-[1.02] shadow-glow-purple"
          >
            <Home className="w-5 h-5" /> Return Home
          </Link>
          <button 
            onClick={() => window.history.back()}
            className="w-full sm:w-auto px-8 py-3.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-white font-lexend font-medium text-[15px] flex items-center justify-center gap-2 transition-all"
          >
            <ArrowLeft className="w-4 h-4" /> Go Back
          </button>
        </div>

        {/* Footer Branding */}
        <div className="pt-12">
          <span className="font-lexend font-bold text-[14px] tracking-[0.2em] text-[#333]">
            DEV<span className="text-[#444]">OCEAN</span>
          </span>
        </div>
      </div>
    </div>
  );
}

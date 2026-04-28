"use client";

import React from "react";
import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { RoleGuard } from "@/components/providers/RoleGuard";
import { HiringPostForm } from "@/components/client/HiringPostForm";

export default function CreateHiringPostPage() {
  return (
    <RoleGuard allowedRole="client" redirectTo="/client-reach">
      <div className="min-h-screen bg-black text-white pb-24 pt-[80px] md:pt-[100px]">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8">
          {/* Back link */}
          <Link 
            href="/client-portal" 
            className="flex items-center gap-2 text-[#A0A0A0] hover:text-white transition-colors mb-8 group w-fit"
          >
            <ChevronLeft className="w-4 h-4 group-hover:-translate-x-1 transition-transform" />
            <span className="font-mona text-sm">Back to Client Portal</span>
          </Link>

          {/* Header */}
          <div className="mb-10">
            <h1 className="font-lexend font-bold text-[32px] md:text-[40px] text-white leading-tight mb-4">
              Submit Hiring Post
            </h1>
            <p className="font-mona text-[16px] text-[#A0A0A0]">
              Fill out the details below to find the perfect developer for your project.
            </p>
          </div>

          {/* Form Container */}
          <div className="bg-shiny-card border border-white/10 rounded-[20px] p-6 md:p-10 shadow-shiny-card">
            <HiringPostForm isPage={true} />
          </div>
          
          {/* Support Note */}
          <p className="mt-8 text-center font-mona text-[13px] text-[#555555]">
            Need help? Contact our support team or check the <Link href="/docs/hiring" className="text-brand-purple hover:underline">Hiring Guide</Link>.
          </p>
        </div>
      </div>
    </RoleGuard>
  );
}

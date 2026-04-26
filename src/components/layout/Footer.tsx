'use client'

import React from 'react'
import Link from 'next/link'
import { DOMAINS } from '@/constants/domains'
import Image from 'next/image'
import { Github, Twitter, Linkedin, MessageSquare } from 'lucide-react'

export function Footer() {
  const currentYear = new Date().getFullYear()

  return (
    <footer className="w-full bg-[#1b1b20] border-t border-brand-purple/20 pt-16 pb-8 px-6">
      <div className="max-w-7xl mx-auto flex flex-col">
        
        {/* Top: 4 Columns */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-12 mb-16">
          
          {/* Column 1: Brand */}
          <div className="flex flex-col gap-4">
            <Link href="/" className="flex items-center gap-2 relative z-50 group">
              <div className="w-12 h-12 flex items-center justify-center group-hover:scale-110 transition-transform duration-500">
                <Image 
                  src="/devsynqlogo.png" 
                  alt="DEVSYNQ Logo" 
                  width={48} 
                  height={48} 
                  className="w-11 h-11 object-contain drop-shadow-[0_0_10px_rgba(45,212,191,0.4)]"
                />
              </div>
              <span className="font-michroma text-[20px] md:text-[22px] tracking-tight text-white uppercase" style={{ letterSpacing: '0.05em' }}>
                DEVSY<span className="text-brand-purple">NQ</span>
              </span>
            </Link>
            <p className="font-mona text-[14px] text-[#555555] max-w-[250px] mt-2">
              The premier ecosystem for tech professionals to find co-builders and launch real projects.
            </p>
            <div className="flex items-center gap-4 mt-2">
              <Link href="#" className="text-[#555] hover:text-white transition-colors duration-200">
                <Github className="w-5 h-5" />
              </Link>
              <Link href="#" className="text-[#555] hover:text-brand-cyan transition-colors duration-200">
                <Twitter className="w-5 h-5" />
              </Link>
              <Link href="#" className="text-[#555] hover:text-[#0A66C2] transition-colors duration-200">
                <Linkedin className="w-5 h-5" />
              </Link>
              <Link href="#" className="text-[#555] hover:text-[#5865F2] transition-colors duration-200">
                <MessageSquare className="w-5 h-5" />
              </Link>
            </div>
          </div>

          {/* Column 2: Platform */}
          <div className="flex flex-col gap-4">
            <h4 className="font-lexend font-semibold text-[15px] text-white mb-2">Platform</h4>
            <Link href="/" className="font-mona text-[14px] text-[#888] hover:text-white transition-colors duration-200">Home</Link>
            <Link href="/profession" className="font-mona text-[14px] text-[#888] hover:text-white transition-colors duration-200">Profession Search</Link>
            <Link href="/opinions" className="font-mona text-[14px] text-[#888] hover:text-white transition-colors duration-200">Opinions & Feedback</Link>
            <Link href="/active-team" className="font-mona text-[14px] text-[#888] hover:text-white transition-colors duration-200">Active Teams</Link>
            <Link href="/profile" className="font-mona text-[14px] text-[#888] hover:text-white transition-colors duration-200">My Profile</Link>
          </div>

          {/* Column 3: Tech Domains */}
          <div className="flex flex-col gap-4">
            <h4 className="font-lexend font-semibold text-[15px] text-white mb-2">Tech Domains</h4>
            <Link href={`/profession/${DOMAINS[0].id}`} className="font-mona text-[14px] text-[#888] hover:text-white transition-colors duration-200">{DOMAINS[0].name}</Link>
            <Link href={`/profession/${DOMAINS[1].id}`} className="font-mona text-[14px] text-[#888] hover:text-white transition-colors duration-200">{DOMAINS[1].name}</Link>
            <Link href={`/profession/${DOMAINS[12].id}`} className="font-mona text-[14px] text-[#888] hover:text-white transition-colors duration-200">{DOMAINS[12].name}</Link>
            <Link href={`/profession/${DOMAINS[13].id}`} className="font-mona text-[14px] text-[#888] hover:text-white transition-colors duration-200">{DOMAINS[13].name}</Link>
            <Link href={`/profession/${DOMAINS[6].id}`} className="font-mona text-[14px] text-[#888] hover:text-white transition-colors duration-200">{DOMAINS[6].name}</Link>
            <Link href={`/profession/${DOMAINS[5].id}`} className="font-mona text-[14px] text-[#888] hover:text-white transition-colors duration-200">{DOMAINS[5].name}</Link>
            <Link href="/profession" className="font-mona text-[14px] text-brand-cyan hover:text-white transition-colors duration-200 font-medium mt-1 hover:underline">View All 27 &rarr;</Link>
          </div>

          {/* Column 4: Company */}
          <div className="flex flex-col gap-4">
            <h4 className="font-lexend font-semibold text-[15px] text-white mb-2">Company</h4>
            <Link href="/about" className="font-mona text-[14px] text-[#888] hover:text-white transition-colors duration-200">About DEVSYNQ</Link>
            <Link href="/blog" className="font-mona text-[14px] text-[#888] hover:text-white transition-colors duration-200">Engineering Blog</Link>
            <Link href="/careers" className="font-mona text-[14px] text-[#888] hover:text-white transition-colors duration-200">Careers</Link>
            <Link href="/privacy" className="font-mona text-[14px] text-[#888] hover:text-white transition-colors duration-200">Privacy Policy</Link>
            <Link href="/terms" className="font-mona text-[14px] text-[#888] hover:text-white transition-colors duration-200">Terms of Service</Link>
            <Link href="/security" className="font-mona text-[14px] text-[#888] hover:text-white transition-colors duration-200">Security</Link>
          </div>

        </div>

        {/* Bottom Bar */}
        <div className="w-full pt-8 border-t border-white/[0.05] flex flex-col md:flex-row items-center justify-between gap-4">
          <p className="font-mona text-[13px] text-[#444444]">
            &copy; {currentYear} DEVSYNQ. Built for tech builders.
          </p>
          <div className="flex items-center justify-center font-mono text-[11px] text-[#333333] select-none">
            Next.js &middot; Supabase &middot; Clerk &middot; AES-256-GCM
          </div>
        </div>

      </div>
    </footer>
  )
}


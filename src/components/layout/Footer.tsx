'use client'

import React from 'react'
import Link from 'next/link'
import { DOMAINS } from '@/constants/domains'
import { Github, Twitter, Linkedin, MessageSquare, ExternalLink } from 'lucide-react'
import { Logo } from '../ui/Logo'

export function Footer() {
  const currentYear = new Date().getFullYear()

  return (
    <footer className="w-full bg-[#050505] border-t border-white/10 pt-24 pb-12 px-6 relative overflow-hidden">
      <div className="max-w-7xl mx-auto relative z-10">
        
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-12 mb-20">
          
          {/* Brand & Social */}
          <div className="flex flex-col gap-6">
            <Link href="/" className="inline-block">
               <Logo size="md" />
            </Link>
            <p className="font-fredoka text-[16px] text-zinc-400 leading-relaxed max-w-[280px]">
              The high-performance network for tech builders to unite, collaborate, and ship real-world products.
            </p>
            <div className="flex items-center gap-4 mt-2">
              {[
                { icon: Github, href: '#', color: 'hover:text-black' },
                { icon: Twitter, href: '#', color: 'hover:text-blue-400' },
                { icon: Linkedin, href: '#', color: 'hover:text-blue-700' },
                { icon: MessageSquare, href: '#', color: 'hover:text-blue-600' }
              ].map((social, i) => (
                <Link 
                  key={i} 
                  href={social.href} 
                  className={`w-10 h-10 rounded-full bg-[#13131A] border border-white/10 flex items-center justify-center text-zinc-500 transition-all duration-300 hover:border-white/20 hover:shadow-sm ${social.color}`}
                >
                  <social.icon className="w-5 h-5" />
                </Link>
              ))}
            </div>
          </div>

          {/* Navigation Groups */}
          <div className="flex flex-col gap-6">
            <h4 className="font-lexend font-bold text-[15px] text-white uppercase tracking-wider">Platform</h4>
            <div className="flex flex-col gap-4">
              {[
                { name: 'Home', href: '/' },
                { name: 'Profession Search', href: '/profession' },
                { name: 'Active Teams', href: '/active-team' },
                { name: 'Public Feed', href: '/home' },
                { name: 'Client Reach', href: '/client-reach' }
              ].map((item) => (
                <Link 
                  key={item.name} 
                  href={item.href} 
                  className="font-fredoka text-[15px] text-zinc-400 hover:text-blue-500 transition-colors w-fit"
                >
                  {item.name}
                </Link>
              ))}
            </div>
          </div>

          <div className="flex flex-col gap-6">
            <h4 className="font-lexend font-bold text-[15px] text-white uppercase tracking-wider">Top Domains</h4>
            <div className="flex flex-col gap-4">
              {DOMAINS.slice(0, 5).map((domain) => (
                <Link 
                  key={domain.id} 
                  href={`/profession/${domain.id}`} 
                  className="font-fredoka text-[15px] text-zinc-400 hover:text-blue-500 transition-colors w-fit flex items-center gap-2"
                >
                  {domain.name}
                </Link>
              ))}
              <Link href="/profession" className="font-lexend font-bold text-[14px] text-blue-500 flex items-center gap-1 group">
                View All 27 Domains <ExternalLink className="w-3 h-3 transition-transform group-hover:translate-x-1" />
              </Link>
            </div>
          </div>

          <div className="flex flex-col gap-6">
            <h4 className="font-lexend font-bold text-[15px] text-white uppercase tracking-wider">Resources</h4>
            <div className="flex flex-col gap-4">
              {[
                { name: 'Security Architecture', href: '/security' },
                { name: 'API Documentation', href: '/api-docs' },
                { name: 'Privacy Policy', href: '/privacy' },
                { name: 'Terms of Use', href: '/terms' },
                { name: 'About DEVOCEAN', href: '/about' }
              ].map((item) => (
                <Link 
                  key={item.name} 
                  href={item.href} 
                  className="font-fredoka text-[15px] text-zinc-400 hover:text-blue-500 transition-colors w-fit"
                >
                  {item.name}
                </Link>
              ))}
            </div>
          </div>

        </div>

        {/* Huge Text */}
        <div className="flex justify-center items-center pb-12 pt-4 w-full overflow-hidden">
          <h1 
            className="text-[12vw] sm:text-[10vw] md:text-[9vw] lg:text-[8vw] font-orbitron font-black tracking-widest w-full text-center leading-none"
          >
            <span className="text-white">DEV</span>
            <span className="text-[#00FFFF]">OCEAN</span>
          </h1>
        </div>

        {/* Bottom Bar */}
        <div className="pt-8 border-t border-white/10 flex flex-col md:flex-row items-center justify-between gap-6">
          <div className="flex items-center gap-6">
            <p className="font-fredoka text-[14px] text-zinc-500">
              &copy; {currentYear} DEVOCEAN Platform. Built for the next generation of builders.
            </p>
          </div>
          <div className="flex items-center gap-4">
            <div className="px-3 py-1 rounded-full bg-green-500/10 border border-green-500/20 flex items-center gap-2">
              <div className="w-1.5 h-1.5 rounded-full bg-green-500 animate-pulse" />
              <span className="text-[11px] font-lexend font-bold text-green-400 uppercase tracking-tighter">Systems Operational</span>
            </div>
            <span className="text-zinc-600 font-light">|</span>
            <span className="font-mono text-[11px] text-zinc-500 uppercase">AES-256-GCM Secured</span>
          </div>
        </div>

      </div>
      
      {/* Subtle Background Pattern */}
      <div className="absolute bottom-0 right-0 w-[500px] h-[500px] bg-blue-900/10 blur-[120px] rounded-full -mr-64 -mb-64 pointer-events-none" />
    </footer>
  )
}

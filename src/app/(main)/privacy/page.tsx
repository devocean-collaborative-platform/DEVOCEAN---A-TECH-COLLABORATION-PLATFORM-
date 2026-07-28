import React from 'react'
import { Shield, Lock } from 'lucide-react'

export default function PrivacyPage() {
  return (
    <div className="min-h-screen bg-[#050505] pt-32 pb-20 px-6 flex flex-col items-center relative overflow-hidden text-white">
      <div className="absolute top-1/4 left-1/4 w-[600px] h-[600px] bg-brand-cyan/10 blur-[150px] rounded-full pointer-events-none" />
      <div className="absolute bottom-1/4 right-1/4 w-[600px] h-[600px] bg-brand-purple/10 blur-[150px] rounded-full pointer-events-none" />
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-full h-[800px] bg-[radial-gradient(ellipse_at_center,rgba(255,255,255,0.05)_0%,transparent_60%)] pointer-events-none" />
      
      <div className="max-w-4xl w-full relative z-10">
        <div className="flex flex-col items-center text-center gap-6 mb-16">
          <div className="w-20 h-20 rounded-2xl bg-brand-cyan/10 border border-brand-cyan/20 flex items-center justify-center shadow-[0_0_40px_rgba(0,229,255,0.3)]">
            <Shield className="w-10 h-10 text-brand-cyan" />
          </div>
          <div>
            <h1 className="font-lexend text-5xl md:text-6xl font-bold mb-4 bg-gradient-to-br from-white to-gray-400 bg-clip-text text-transparent">Privacy Policy</h1>
            <p className="font-mona text-base text-white/50 uppercase tracking-widest">Last Updated: April 2026</p>
          </div>
        </div>

        <div className="space-y-12 font-mona text-white/70 leading-relaxed text-base md:text-lg">
          <section className="p-8 rounded-[24px] bg-white/[0.02] border border-white/[0.05] shadow-2xl backdrop-blur-md">
            <h2 className="text-white font-lexend text-2xl font-bold mb-5 flex items-center gap-3">
              <span className="w-8 h-8 rounded-full bg-brand-cyan/20 flex items-center justify-center text-brand-cyan text-sm">1</span>
              Data Collection & Usage
            </h2>
            <p className="mb-4">At DEVOCEAN, we believe that your data is exactly that—yours. We collect only the absolute minimal personal information necessary to authenticate your account securely via Clerk and to ensure the core functionalities of the platform operate flawlessly. This includes essential profile details, professional links, and communication metadata required to facilitate seamless connections between developers.</p>
            <p>We adamantly refuse to monetize your privacy. We do not, and will never, sell your personal information, codebase insights, or communication logs to third-party advertisers, data brokers, or external entities. Every byte of data collected is strictly utilized to enhance your experience, match you with relevant opportunities, and maintain the integrity of our ecosystem.</p>
          </section>

          <section className="p-8 rounded-[24px] bg-white/[0.02] border border-white/[0.05] shadow-2xl backdrop-blur-md">
            <h2 className="text-white font-lexend text-2xl font-bold mb-5 flex items-center gap-3">
              <span className="w-8 h-8 rounded-full bg-brand-purple/20 flex items-center justify-center text-brand-purple text-sm">2</span>
              Workspace Encryption
            </h2>
            <p className="mb-4">Collaboration requires absolute trust, which is why DEVOCEAN implements rigorous encryption standards across all workspaces. Every message you send, every file you upload, and every line of code you share within a workspace is encrypted in transit and at rest. We leverage advanced cryptographic protocols to ensure that interception is mathematically infeasible.</p>
            <p>Access control is inherently zero-trust. Only explicitly verified and invited members of a specific workspace hold the decryption keys required to view the content within that environment. Not even DEVOCEAN administrators or backend engineers can access your private communications, safeguarding your intellectual property and sensitive project discussions from unauthorized eyes.</p>
          </section>

          <section className="p-8 rounded-[24px] bg-gradient-to-br from-brand-purple/10 to-transparent border border-brand-purple/30 flex flex-col md:flex-row items-start gap-6 shadow-[0_0_40px_rgba(163,82,255,0.1)]">
            <div className="w-14 h-14 rounded-2xl bg-brand-purple/20 flex items-center justify-center shrink-0">
              <Lock className="w-7 h-7 text-brand-purple" />
            </div>
            <div>
              <h3 className="text-white font-lexend text-2xl font-bold mb-4">3. Security First Paradigm</h3>
              <p className="mb-4">Our infrastructure is built on a "Security First" paradigm. We utilize industry-standard AES-256 encryption algorithms, continuous vulnerability scanning, and periodic, independent security audits by top-tier cybersecurity firms. Our database is partitioned to enforce strict data isolation, and we comply with global privacy regulations including GDPR and CCPA.</p>
              <p>We also empower you with granular control over your own visibility. You dictate what information is public, what is restricted to teammates, and what remains entirely private. Your privacy settings are respected globally across the platform, giving you the confidence to build without compromise.</p>
            </div>
          </section>
          
          <p className="text-sm italic pt-12 border-t border-white/10 text-center text-white/40">
            This document outlines our comprehensive privacy practices. For specific legal inquiries, data export requests, or to view the exhaustive legal documentation, please contact our privacy team directly at privacy@DEVOCEAN.com.
          </p>
        </div>
      </div>
    </div>
  )
}

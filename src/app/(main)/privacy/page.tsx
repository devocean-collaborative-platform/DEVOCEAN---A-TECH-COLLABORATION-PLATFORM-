import React from 'react'
import { Shield, Lock } from 'lucide-react'

export default function PrivacyPage() {
  return (
    <div className="min-h-screen bg-[#050505] pt-32 pb-20 px-6 flex flex-col items-center relative overflow-hidden text-white">
      <div className="max-w-3xl w-full relative z-10">
        <div className="flex items-center gap-4 mb-12">
          <div className="w-12 h-12 rounded-xl bg-brand-cyan/10 border border-brand-cyan/20 flex items-center justify-center">
            <Shield className="w-6 h-6 text-brand-cyan" />
          </div>
          <div>
            <h1 className="font-lexend text-3xl font-bold">Privacy Policy</h1>
            <p className="font-mona text-sm text-white/40">Last Updated: April 2026</p>
          </div>
        </div>

        <div className="space-y-10 font-mona text-white/60 leading-relaxed">
          <section>
            <h2 className="text-white font-lexend text-xl font-bold mb-4">1. Data Collection</h2>
            <p>DEVOCEAN collects minimal personal data required for account authentication (via Clerk) and platform functionality. We prioritize your privacy and do not sell your personal information to third parties.</p>
          </section>

          <section>
            <h2 className="text-white font-lexend text-xl font-bold mb-4">2. Workspace Encryption</h2>
            <p>All workspace communications, including chat and legal documents, are encrypted. Only verified members of a workspace can access the content within that specific environment.</p>
          </section>

          <section className="p-8 rounded-2xl bg-white/[0.02] border border-white/[0.05] flex items-start gap-4">
            <Lock className="w-5 h-5 text-brand-purple shrink-0 mt-1" />
            <div>
              <h3 className="text-white font-lexend font-bold mb-2">3. Security First</h3>
              <p className="text-sm">We use industry-standard AES-256 encryption and periodic security audits to ensure your project data remains protected at all times.</p>
            </div>
          </section>
          
          <p className="text-xs italic pt-12 border-t border-white/5">
            This is a summary of our privacy practices. For the full legal document, please contact legal@DEVOCEAN.com.
          </p>
        </div>
      </div>
    </div>
  )
}


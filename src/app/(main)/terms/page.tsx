import React from 'react'
import { FileText, Gavel } from 'lucide-react'

export default function TermsPage() {
  return (
    <div className="min-h-screen bg-[#050505] pt-32 pb-20 px-6 flex flex-col items-center relative overflow-hidden text-white">
      <div className="max-w-3xl w-full relative z-10">
        <div className="flex items-center gap-4 mb-12">
          <div className="w-12 h-12 rounded-xl bg-brand-purple/10 border border-brand-purple/20 flex items-center justify-center">
            <Gavel className="w-6 h-6 text-brand-purple" />
          </div>
          <div>
            <h1 className="font-lexend text-3xl font-bold">Terms of Service</h1>
            <p className="font-mona text-sm text-white/40">Last Updated: April 2026</p>
          </div>
        </div>

        <div className="space-y-10 font-mona text-white/60 leading-relaxed">
          <section>
            <h2 className="text-white font-lexend text-xl font-bold mb-4">1. Acceptance of Terms</h2>
            <p>By accessing or using the DEVOCEAN platform, you agree to be bound by these Terms of Service. If you do not agree to all of these terms, do not use the service.</p>
          </section>

          <section>
            <h2 className="text-white font-lexend text-xl font-bold mb-4">2. User Responsibility</h2>
            <p>Users are responsible for the content they post and the collaborations they initiate. DEVOCEAN is a platform for connection and project management; we are not responsible for the outcomes of individual projects.</p>
          </section>

          <section className="p-8 rounded-2xl bg-white/[0.02] border border-white/[0.05] flex items-start gap-4">
            <FileText className="w-5 h-5 text-brand-cyan shrink-0 mt-1" />
            <div>
              <h3 className="text-white font-lexend font-bold mb-2">3. Platform Usage</h3>
              <p className="text-sm">Abuse of the collaboration features, harassment of other users, or attempting to bypass platform security will result in immediate termination of the account.</p>
            </div>
          </section>
          
          <p className="text-xs italic pt-12 border-t border-white/5 text-white/20">
            DEVOCEAN is currently in Beta. Terms are subject to change as the platform evolves.
          </p>
        </div>
      </div>
    </div>
  )
}


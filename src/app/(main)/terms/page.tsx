import React from 'react'
import { FileText, Gavel } from 'lucide-react'

export default function TermsPage() {
  return (
    <div className="min-h-screen bg-[#050505] pt-32 pb-20 px-6 flex flex-col items-center relative overflow-hidden text-white">
      <div className="absolute top-0 right-0 w-[800px] h-[800px] bg-[conic-gradient(from_90deg_at_50%_50%,rgba(163,82,255,0.1)_0%,transparent_50%)] blur-[100px] pointer-events-none" />
      <div className="absolute bottom-0 left-0 w-[800px] h-[800px] bg-[conic-gradient(from_270deg_at_50%_50%,rgba(0,229,255,0.1)_0%,transparent_50%)] blur-[100px] pointer-events-none" />

      <div className="max-w-4xl w-full relative z-10">
        <div className="flex flex-col items-center text-center gap-6 mb-16">
          <div className="w-20 h-20 rounded-2xl bg-brand-purple/10 border border-brand-purple/20 flex items-center justify-center shadow-[0_0_40px_rgba(163,82,255,0.3)]">
            <Gavel className="w-10 h-10 text-brand-purple" />
          </div>
          <div>
            <h1 className="font-lexend text-5xl md:text-6xl font-bold mb-4 bg-gradient-to-br from-white to-gray-400 bg-clip-text text-transparent">Terms of Service</h1>
            <p className="font-mona text-base text-white/50 uppercase tracking-widest">Last Updated: April 2026</p>
          </div>
        </div>

        <div className="space-y-12 font-mona text-white/70 leading-relaxed text-base md:text-lg">
          <section className="p-8 rounded-[24px] bg-white/[0.02] border border-white/[0.05] shadow-2xl backdrop-blur-md">
            <h2 className="text-white font-lexend text-2xl font-bold mb-5 flex items-center gap-3">
              <span className="w-8 h-8 rounded-full bg-brand-purple/20 flex items-center justify-center text-brand-purple text-sm">1</span>
              Acceptance of Terms & Registration
            </h2>
            <p className="mb-4">By accessing, registering for, or using the DEVOCEAN platform, you unequivocally agree to be bound by these Terms of Service. These terms constitute a legally binding agreement between you and DEVOCEAN. If you do not agree to every provision outlined here, you must immediately cease all use of our services.</p>
            <p>During registration, you are obligated to provide accurate, current, and complete information. You are solely responsible for maintaining the confidentiality of your account credentials and for all activities that occur under your account. DEVOCEAN reserves the right to suspend or terminate accounts that provide fraudulent information or exhibit suspicious activities that violate community trust.</p>
          </section>

          <section className="p-8 rounded-[24px] bg-white/[0.02] border border-white/[0.05] shadow-2xl backdrop-blur-md">
            <h2 className="text-white font-lexend text-2xl font-bold mb-5 flex items-center gap-3">
              <span className="w-8 h-8 rounded-full bg-brand-cyan/20 flex items-center justify-center text-brand-cyan text-sm">2</span>
              User Responsibility & Content Ownership
            </h2>
            <p className="mb-4">DEVOCEAN is a decentralized collaboration hub; however, users retain full ownership and bear ultimate responsibility for the content they post, the code they share, and the projects they initiate. You warrant that any material you upload does not infringe upon the intellectual property rights, copyrights, or trade secrets of any third party.</p>
            <p>While DEVOCEAN facilitates connection and project management, we are not a party to any agreements made between users, nor are we responsible for the outcomes, financial transactions, or disputes arising from individual collaborations. We provide the infrastructure; the execution remains the sole purview of the collaborating parties.</p>
          </section>

          <section className="p-8 rounded-[24px] bg-gradient-to-br from-brand-cyan/10 to-transparent border border-brand-cyan/30 flex flex-col md:flex-row items-start gap-6 shadow-[0_0_40px_rgba(0,229,255,0.1)]">
            <div className="w-14 h-14 rounded-2xl bg-brand-cyan/20 flex items-center justify-center shrink-0">
              <FileText className="w-7 h-7 text-brand-cyan" />
            </div>
            <div>
              <h3 className="text-white font-lexend text-2xl font-bold mb-4">3. Platform Usage & Restrictions</h3>
              <p className="mb-4">DEVOCEAN is engineered for professional, constructive collaboration. Abuse of our features, harassment of fellow developers, distribution of malicious code (malware, spyware), or attempting to bypass, exploit, or reverse-engineer our platform's security mechanisms are strict violations of these terms.</p>
              <p>Such violations will result in immediate, irreversible account termination without prior notice, potential legal action, and a permanent ban from the DEVOCEAN ecosystem. We maintain a zero-tolerance policy for actions that compromise the safety, integrity, or performance of our community and infrastructure.</p>
            </div>
          </section>
          
          <p className="text-sm italic pt-12 border-t border-white/10 text-center text-white/40">
            DEVOCEAN is currently in active development. These Terms of Service are subject to continuous refinement as our platform evolves. Continued use of the service following any updates signifies your acceptance of the revised terms.
          </p>
        </div>
      </div>
    </div>
  )
}

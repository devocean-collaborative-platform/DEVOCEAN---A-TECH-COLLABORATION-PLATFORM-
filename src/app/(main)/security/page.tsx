import React from 'react'
import { ShieldAlert, Fingerprint, EyeOff, Key } from 'lucide-react'

export default function SecurityPage() {
  return (
    <div className="min-h-screen bg-[#050505] pt-32 pb-20 px-6 flex flex-col items-center relative overflow-hidden text-white">
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[600px] h-[600px] bg-brand-cyan/5 blur-[150px] rounded-full pointer-events-none" />
      
      <div className="max-w-4xl w-full relative z-10">
        <div className="text-center mb-16">
          <div className="w-16 h-16 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-center mb-8 mx-auto shadow-glow-cyan/10">
            <ShieldAlert className="w-8 h-8 text-brand-cyan" />
          </div>
          <h1 className="font-lexend text-5xl font-bold mb-4 tracking-tight">Security at DEVOCEAN</h1>
          <p className="font-mona text-lg text-white/50 max-w-2xl mx-auto">
            We employ cutting-edge cryptographic standards and infrastructure security to protect your project IP and team communications.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
          {[
            {
              title: 'AES-256 Encryption',
              desc: 'Every message and document in your workspace is encrypted at rest using industry-standard AES-256 protocols.',
              icon: Lock
            },
            {
              title: 'Zero-Trust Architecture',
              desc: 'No one outside your defined team—including DEVOCEAN administrators—can access your private workspace data.',
              icon: Fingerprint
            },
            {
              title: 'Encrypted Real-Time',
              desc: 'Socket communications and real-time events are transmitted over secure, encrypted channels.',
              icon: EyeOff
            },
            {
              title: 'Authenticated Access',
              desc: 'Multi-factor authentication via Clerk ensures that only verified professionals gain entry to the system.',
              icon: Key
            }
          ].map((item, idx) => (
            <div key={idx} className="p-8 rounded-[28px] bg-white/[0.02] border border-white/[0.06] backdrop-blur-xl hover:bg-white/[0.04] transition-all group">
              <div className="w-12 h-12 rounded-xl bg-white/5 border border-white/10 flex items-center justify-center mb-6 group-hover:scale-110 transition-transform">
                <item.icon className="w-5 h-5 text-brand-cyan" />
              </div>
              <h3 className="font-lexend text-xl font-bold mb-3">{item.title}</h3>
              <p className="font-mona text-sm text-white/40 leading-relaxed">{item.desc}</p>
            </div>
          ))}
        </div>

        <div className="mt-20 p-8 rounded-3xl bg-brand-purple/5 border border-brand-purple/20 text-center">
            <h4 className="font-lexend text-lg font-bold mb-2 text-brand-purple-light">Report a Vulnerability</h4>
            <p className="font-mona text-sm text-white/60 mb-6">Security is a collective effort. If you find a bug, we want to know.</p>
            <button className="px-8 py-3 rounded-full bg-brand-purple text-white font-lexend font-bold text-sm shadow-glow-purple hover:bg-brand-purple-light transition-all">
              Contact Security Team
            </button>
        </div>
      </div>
    </div>
  )
}

function Lock(props: any) {
    return (
      <svg
        {...props}
        xmlns="http://www.w3.org/2000/svg"
        width="24"
        height="24"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <rect width="18" height="11" x="3" y="11" rx="2" ry="2" />
        <path d="M7 11V7a5 5 0 0 1 10 0v4" />
      </svg>
    )
  }


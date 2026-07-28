import React from 'react'
import { ShieldAlert, Fingerprint, EyeOff, Key } from 'lucide-react'

export default function SecurityPage() {
  return (
    <div className="min-h-screen bg-[#050505] pt-32 pb-20 px-6 flex flex-col items-center relative overflow-hidden text-white">
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[800px] h-[800px] bg-brand-cyan/10 blur-[200px] rounded-full pointer-events-none" />
      <div className="absolute bottom-0 right-0 w-[600px] h-[600px] bg-[radial-gradient(ellipse,rgba(0,229,255,0.05)_0%,transparent_60%)] pointer-events-none" />
      
      <div className="max-w-5xl w-full relative z-10">
        <div className="text-center mb-16">
          <div className="w-20 h-20 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-center mb-8 mx-auto shadow-[0_0_40px_rgba(0,229,255,0.3)]">
            <ShieldAlert className="w-10 h-10 text-brand-cyan" />
          </div>
          <h1 className="font-lexend text-5xl md:text-6xl font-bold mb-6 tracking-tight bg-gradient-to-br from-white to-gray-400 bg-clip-text text-transparent">Security Architecture</h1>
          <p className="font-mona text-lg md:text-xl text-white/60 max-w-3xl mx-auto leading-relaxed">
            At DEVOCEAN, security is not an afterthought; it is the foundational layer of our entire ecosystem. We employ military-grade cryptographic standards, immutable infrastructure security, and rigorous compliance checks to ensure that your project IP and team communications remain absolutely uncompromised.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-8 mb-16">
          {[
            {
              title: 'AES-256 Encryption at Rest',
              desc: 'Data persistence is safeguarded by AES-256 encryption. Every message, file attachment, and project brief stored in our databases is encrypted at rest. Our key management systems are isolated, ensuring that a database compromise yields nothing but indecipherable ciphertext.',
              icon: ShieldAlert
            },
            {
              title: 'Zero-Trust Architecture',
              desc: 'We operate on a strict Zero-Trust model. No entity—whether external traffic, internal microservices, or even DEVOCEAN administrators—is trusted by default. Access to private workspace data requires rigorous, continuous cryptographic verification of identity and authorization context.',
              icon: Fingerprint
            },
            {
              title: 'End-to-End Encrypted Real-Time',
              desc: 'Our real-time collaboration engines and WebSocket communications are transmitted over TLS 1.3 encrypted channels. Socket payloads are signed and encrypted, preventing man-in-the-middle attacks and ensuring that your live collaboration sessions are completely private.',
              icon: EyeOff
            },
            {
              title: 'Multi-Factor Authenticated Access',
              desc: 'Identity management is powered by enterprise-grade authentication protocols via Clerk. We mandate or strongly recommend Multi-Factor Authentication (MFA) across all accounts, utilizing OAuth 2.0 and biometric verification to guarantee that only verified professionals access the network.',
              icon: Key
            }
          ].map((item, idx) => (
            <div key={idx} className="p-8 rounded-[32px] bg-white/[0.02] border border-white/[0.06] backdrop-blur-xl hover:bg-white/[0.04] transition-all group shadow-xl hover:shadow-[0_0_30px_rgba(0,229,255,0.08)]">
              <div className="w-14 h-14 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-center mb-6 group-hover:scale-110 transition-transform shadow-inner">
                <item.icon className="w-6 h-6 text-brand-cyan" />
              </div>
              <h3 className="font-lexend text-2xl font-bold mb-4">{item.title}</h3>
              <p className="font-mona text-base text-white/60 leading-relaxed">{item.desc}</p>
            </div>
          ))}
        </div>

        <div className="mt-8 p-10 rounded-[32px] bg-gradient-to-r from-brand-purple/10 to-brand-cyan/10 border border-white/10 text-center shadow-2xl relative overflow-hidden">
            <div className="absolute inset-0 bg-[linear-gradient(45deg,transparent_25%,rgba(255,255,255,0.05)_50%,transparent_75%)] bg-[length:250%_250%,100%_100%] animate-shimmer pointer-events-none" />
            <h4 className="font-lexend text-2xl font-bold mb-4 text-white relative z-10">Report a Vulnerability</h4>
            <p className="font-mona text-base text-white/70 mb-8 max-w-2xl mx-auto relative z-10">
              Security is a collective effort. If you are a security researcher or a user who has discovered a potential vulnerability in the DEVOCEAN platform, we want to know immediately. We run a private bug bounty program for critical disclosures.
            </p>
            <button className="px-10 py-4 rounded-full bg-brand-cyan text-black font-lexend font-bold text-sm shadow-[0_0_20px_rgba(0,229,255,0.4)] hover:bg-cyan-400 transition-all hover:scale-105 active:scale-95 relative z-10">
              Contact Security Team
            </button>
        </div>
      </div>
    </div>
  )
}

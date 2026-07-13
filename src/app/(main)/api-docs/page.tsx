import React from 'react'
import { Server, Code, Layers, FileJson } from 'lucide-react'

export default function ApiDocsPage() {
  return (
    <div className="min-h-screen bg-[#050505] pt-32 pb-20 px-6 flex flex-col items-center relative overflow-hidden text-white">
      <div className="absolute top-0 right-1/2 translate-x-1/2 w-[600px] h-[600px] bg-brand-cyan/5 blur-[150px] rounded-full pointer-events-none" />
      
      <div className="max-w-4xl w-full relative z-10">
        <div className="text-center mb-16">
          <div className="w-16 h-16 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-center mb-8 mx-auto shadow-glow-cyan/10">
            <Server className="w-8 h-8 text-brand-cyan" />
          </div>
          <h1 className="font-lexend text-5xl font-bold mb-4 tracking-tight">API Documentation</h1>
          <p className="font-mona text-lg text-white/50 max-w-2xl mx-auto">
            Integrate DEVOCEAN's powerful backend infrastructure directly into your workflows. Explore our RESTful endpoints, WebSockets, and SDKs.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
          {[
            {
              title: 'REST API',
              desc: 'Standard HTTP endpoints for managing projects, profiles, and team data with comprehensive JSON responses.',
              icon: FileJson
            },
            {
              title: 'Real-Time WebSockets',
              desc: 'Subscribe to instant updates for messages, notifications, and live collaboration states.',
              icon: Layers
            },
            {
              title: 'Authentication',
              desc: 'Secure your API requests using our advanced OAuth 2.0 flows and scoped access tokens.',
              icon: Code
            },
            {
              title: 'Rate Limits & Quotas',
              desc: 'Understand our robust rate-limiting architecture designed for enterprise-grade scalability.',
              icon: Server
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

        <div className="mt-20 p-8 rounded-3xl bg-brand-cyan/5 border border-brand-cyan/20 text-center">
            <h4 className="font-lexend text-lg font-bold mb-2 text-brand-cyan">Developer Portal Access</h4>
            <p className="font-mona text-sm text-white/60 mb-6">Generate API keys and manage your webhooks in the developer portal.</p>
            <button className="px-8 py-3 rounded-full bg-brand-cyan text-black font-lexend font-bold text-sm shadow-glow-cyan hover:bg-cyan-400 transition-all">
              Go to Developer Portal
            </button>
        </div>
      </div>
    </div>
  )
}

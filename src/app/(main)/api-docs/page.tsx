import React from 'react'
import { Server, Code, Layers, FileJson } from 'lucide-react'

export default function ApiDocsPage() {
  return (
    <div className="min-h-screen bg-[#050505] pt-32 pb-20 px-6 flex flex-col items-center relative overflow-hidden text-white">
      <div className="absolute top-0 right-0 w-[800px] h-[800px] bg-[radial-gradient(circle_at_top_right,rgba(0,229,255,0.15)_0%,transparent_60%)] pointer-events-none" />
      <div className="absolute bottom-0 left-0 w-[800px] h-[800px] bg-[radial-gradient(circle_at_bottom_left,rgba(163,82,255,0.15)_0%,transparent_60%)] pointer-events-none" />
      
      <div className="max-w-5xl w-full relative z-10">
        <div className="text-center mb-16">
          <div className="w-20 h-20 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-center mb-8 mx-auto shadow-[0_0_40px_rgba(0,229,255,0.3)]">
            <Server className="w-10 h-10 text-brand-cyan" />
          </div>
          <h1 className="font-lexend text-5xl md:text-6xl font-bold mb-6 tracking-tight bg-gradient-to-br from-white to-gray-400 bg-clip-text text-transparent">API Documentation</h1>
          <p className="font-mona text-lg md:text-xl text-white/60 max-w-3xl mx-auto leading-relaxed">
            Integrate DEVOCEAN's powerful backend infrastructure directly into your workflows. Whether you're building custom CLI tools, automating workspace management, or syncing project data with external platforms, our comprehensive APIs provide the robust connective tissue you need.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-8 mb-16">
          {[
            {
              title: 'REST API & Graph Endpoints',
              desc: 'Consume our standard HTTP RESTful endpoints or leverage structured graph queries for managing projects, user profiles, and team data. Responses are highly optimized, paginated, and formatted in comprehensive JSON for seamless parsing across any language ecosystem.',
              icon: FileJson
            },
            {
              title: 'Real-Time WebSockets & Webhooks',
              desc: 'Subscribe to instant updates via our WebSocket connections for live chat, notification pipelines, and real-time collaboration states. Additionally, configure programmatic Webhooks to trigger external CI/CD pipelines or alerts based on DEVOCEAN events.',
              icon: Layers
            },
            {
              title: 'OAuth 2.0 & Token Authentication',
              desc: 'Secure your integrations using industry-standard OAuth 2.0 flows. Generate scoped Personal Access Tokens (PATs) that restrict API access to specific workspaces or read-only modes, ensuring that third-party applications never overstep their intended bounds.',
              icon: Code
            },
            {
              title: 'Rate Limits & High Availability',
              desc: 'Our API gateways are designed for enterprise-grade scalability, backed by distributed Redis caching and Edge computing. Understand our robust rate-limiting architecture, which gracefully handles bursts while ensuring fair usage and consistent high availability.',
              icon: Server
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

        <div className="mt-8 p-10 rounded-[32px] bg-brand-cyan/5 border border-brand-cyan/20 text-center shadow-[0_0_40px_rgba(0,229,255,0.1)] relative overflow-hidden">
            <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(0,229,255,0.1)_0%,transparent_100%)] pointer-events-none opacity-50" />
            <h4 className="font-lexend text-2xl font-bold mb-4 text-brand-cyan relative z-10">Developer Portal Access</h4>
            <p className="font-mona text-base text-white/70 mb-8 max-w-2xl mx-auto relative z-10">
              Ready to start building? Head over to the Developer Portal to generate your API keys, register your OAuth applications, configure webhooks, and explore our interactive Swagger documentation.
            </p>
            <button className="px-10 py-4 rounded-full bg-brand-cyan text-black font-lexend font-bold text-sm shadow-[0_0_20px_rgba(0,229,255,0.4)] hover:bg-cyan-400 transition-all hover:scale-105 active:scale-95 relative z-10">
              Access Developer Portal
            </button>
        </div>
      </div>
    </div>
  )
}

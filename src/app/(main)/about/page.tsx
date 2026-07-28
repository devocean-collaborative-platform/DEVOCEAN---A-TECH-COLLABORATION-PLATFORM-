import React from 'react'
import { Info, Sparkles } from 'lucide-react'

export default function AboutPage() {
  return (
    <div className="min-h-screen bg-[#050505] pt-32 pb-20 px-6 flex flex-col items-center relative overflow-hidden text-white">
      {/* Background Glows */}
      <div className="absolute top-[-10%] left-[-10%] w-[800px] h-[800px] bg-brand-purple/20 blur-[150px] rounded-full pointer-events-none" />
      <div className="absolute bottom-[-10%] right-[-10%] w-[800px] h-[800px] bg-brand-cyan/20 blur-[150px] rounded-full pointer-events-none" />
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[1000px] h-[1000px] bg-[radial-gradient(circle,rgba(255,255,255,0.03)_0%,transparent_70%)] pointer-events-none" />

      <div className="max-w-5xl w-full relative z-10 flex flex-col items-center text-center">
        <div className="w-16 h-16 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-center mb-8 shadow-[0_0_30px_rgba(163,82,255,0.4)]">
          <Info className="w-8 h-8 text-brand-purple" />
        </div>

        <h1 className="font-lexend text-5xl md:text-7xl font-bold tracking-tight mb-8 bg-gradient-to-b from-white to-white/60 bg-clip-text text-transparent drop-shadow-lg">
          About DEVOCEAN
        </h1>
        
        <p className="font-mona text-lg md:text-xl text-white/70 max-w-3xl mb-16 leading-relaxed">
          DEVOCEAN is the premier ecosystem designed specifically for tech builders, founders, and engineers to discover, collaborate, and launch meaningful projects in an encrypted, high-performance environment. We believe that innovation shouldn't be bottlenecked by fragmented tools or insecure channels. That's why we've built a unified platform where talent meets opportunity, wrapped in an interface that feels like the future.
        </p>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-8 w-full text-left">
          <div className="p-10 rounded-[32px] bg-white/[0.02] border border-white/[0.08] backdrop-blur-xl group hover:border-white/20 transition-all duration-500 shadow-2xl hover:shadow-[0_0_40px_rgba(0,229,255,0.15)] relative overflow-hidden">
            <div className="absolute top-0 right-0 w-64 h-64 bg-brand-cyan/10 blur-[80px] rounded-full -translate-y-1/2 translate-x-1/2 group-hover:bg-brand-cyan/20 transition-colors duration-500" />
            <h3 className="font-lexend text-2xl font-bold mb-4 flex items-center gap-3 relative z-10">
              <Sparkles className="w-6 h-6 text-brand-cyan" /> Our Mission
            </h3>
            <p className="font-mona text-white/60 text-base leading-relaxed relative z-10">
              We aim to bridge the gap between talented individuals and revolutionary projects by providing the tools and network necessary for asynchronous, high-trust collaboration. At DEVOCEAN, our mission is to empower developers worldwide by removing friction from the collaborative process. We provide a space where your technical skills are showcased, your communication is secure, and your focus remains purely on building the next big thing.
            </p>
          </div>
          <div className="p-10 rounded-[32px] bg-white/[0.02] border border-white/[0.08] backdrop-blur-xl group hover:border-white/20 transition-all duration-500 shadow-2xl hover:shadow-[0_0_40px_rgba(163,82,255,0.15)] relative overflow-hidden">
            <div className="absolute bottom-0 left-0 w-64 h-64 bg-brand-purple/10 blur-[80px] rounded-full translate-y-1/2 -translate-x-1/2 group-hover:bg-brand-purple/20 transition-colors duration-500" />
            <h3 className="font-lexend text-2xl font-bold mb-4 flex items-center gap-3 text-white relative z-10">
               The Vision
            </h3>
            <p className="font-mona text-white/60 text-base leading-relaxed relative z-10">
              A future where building together is as easy as pushing code. DEVOCEAN is the hub where the next generation of digital infrastructure is born. We envision a global network of professionals seamlessly connecting, forming ad-hoc teams, and delivering enterprise-grade software without the overhead of traditional corporate structures. Our platform is the bedrock upon which the decentralized, collaborative future of work is built.
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}

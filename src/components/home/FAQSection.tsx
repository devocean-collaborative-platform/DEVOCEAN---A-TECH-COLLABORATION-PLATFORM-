'use client'

import React from 'react'
import { motion } from 'framer-motion'
import * as Accordion from '@radix-ui/react-accordion'
import { Plus } from 'lucide-react'
import { cn } from '@/lib/utils/cn'

const FAQS = [
  {
    q: "Who is DEVOCEAN for?",
    a: "DEVOCEAN is built exclusively for tech builders — software engineers, designers, DevOps, data scientists, and any professional from our 27 supported tech domains who want to find reliable collaborators for their next project."
  },
  {
    q: "Is it free to start?",
    a: "Yes, entirely free. The free tier gives you a professional profile, the ability to browse all domains, upload 3 portfolio projects, and create 1 active team workspace. You only need PRO if you want unlimited access."
  },
  {
    q: "How is this different from LinkedIn/GitHub?",
    a: "LinkedIn is for corporate networking and resumes. GitHub is for code hosting. DEVOCEAN is explicitly for team formation and real-time collaboration. We filter by exact tech stacks and provide end-to-end encrypted workspaces so you can actually build."
  },
  {
    q: "How does a collaboration request work?",
    a: "When you find a developer whose stack matches your needs, you send them a request containing your project brief, compensation/equity model, and timeline. If they accept, an encrypted workspace is instantly provisioned."
  },
  {
    q: "Can I be in multiple teams at once?",
    a: "Yes! PRO users can be in unlimited workspaces simultaneously, allowing you to parallelize your side projects with different teams."
  },
  {
    q: "How secure is the team chat?",
    a: "Every workspace chat uses AES-256-GCM encryption. The keys are managed exclusively on the client side, meaning we (DEVOCEAN) literally cannot read your messages or your codebase IP even if we tried."
  },
  {
    q: "What happens when I upload a project?",
    a: "Your project gets added to your portfolio and the public discovery feed. Other users can view your tech stack integration, see screenshots, and use it to determine if you are the right fit for their team."
  },
  {
    q: "Can I send a request to myself?",
    a: "Nice try, but no. The platform prevents self-requests and spam to ensure that every collaboration is genuine."
  },
  {
    q: "What is the ₹199/month plan?",
    a: "It's an early-adopter deal. You pay just ₹199 per month and get unlimited access to all current and future PRO features."
  },
  {
    q: "How do reviews work?",
    a: "After a workspace is marked as 'completed', team members can review each other. These verified reviews appear on your profile, proving to future collaborators that you actually ship code and don't ghost."
  }
]

export function FAQSection() {
  return (
    <section className="w-full bg-[#000000] py-24 px-6 relative z-10 overflow-hidden">
      {/* Structural Background Glow */}
      <div className="absolute top-1/2 left-[-10%] w-[500px] h-[500px] bg-brand-cyan/5 blur-[120px] rounded-full pointer-events-none opacity-40" />

      <div className="max-w-4xl mx-auto flex flex-col items-center">
        
        <div className="text-center mb-16">
          <motion.div 
            initial={{ opacity: 0, scale: 0.9 }}
            whileInView={{ opacity: 1, scale: 1 }}
            className="inline-block px-4 py-1.5 rounded-full bg-brand-cyan/10 border border-brand-cyan/20 text-brand-cyan text-[11px] font-bold tracking-[0.2em] uppercase mb-6"
          >
            Support
          </motion.div>
          <h2 className="font-lexend font-normal text-[30px] sm:text-[36px] md:text-[42px] text-white leading-tight mx-auto mb-6">
            Common <span className="text-brand-cyan">questions</span>.
          </h2>
          <p className="text-white/40 font-lexend text-[14px] sm:text-[15px] max-w-2xl mx-auto px-4">
            Everything you need to know about the platform, security, and building your team.
          </p>
        </div>

        <div className="w-full px-2 sm:px-0">
          <Accordion.Root type="single" collapsible className="w-full space-y-4" defaultValue="item-0">
            {FAQS.map((faq, index) => (
              <Accordion.Item 
                key={index} 
                value={`item-${index}`}
                className="group relative overflow-hidden rounded-2xl bg-white/[0.02] border border-white/5 data-[state=open]:border-brand-cyan/20 data-[state=open]:bg-white/[0.04] transition-all duration-500"
              >
                <Accordion.Header className="flex">
                  <Accordion.Trigger className="flex flex-1 items-center justify-between p-5 sm:p-6 text-[15px] sm:text-[16px] font-lexend font-normal text-white transition-all outline-none">
                    <span className="text-left group-data-[state=open]:text-brand-cyan transition-colors pr-4">{faq.q}</span>
                    <div className="w-7 h-7 rounded-full border border-white/10 flex items-center justify-center shrink-0 group-data-[state=open]:rotate-45 group-data-[state=open]:border-brand-cyan group-data-[state=open]:bg-brand-cyan/10 transition-all duration-500">
                      <Plus className="w-3.5 h-3.5 text-white/50 group-data-[state=open]:text-brand-cyan" />
                    </div>
                  </Accordion.Trigger>
                </Accordion.Header>

                <Accordion.Content className="overflow-hidden text-white/40 text-[14px] font-lexend leading-relaxed data-[state=closed]:animate-slideUp data-[state=open]:animate-slideDown transition-all duration-300">
                  <div className="px-6 pb-6 pr-12">{faq.a}</div>
                  
                  {/* Subtle Inner Glow for Open State */}
                  <div className="absolute inset-0 bg-brand-cyan/5 opacity-0 group-data-[state=open]:opacity-100 transition-opacity pointer-events-none" />
                </Accordion.Content>
              </Accordion.Item>
            ))}
          </Accordion.Root>
        </div>

      </div>
    </section>
  )
}


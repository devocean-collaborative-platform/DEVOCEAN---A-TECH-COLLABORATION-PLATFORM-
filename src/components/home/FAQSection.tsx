'use client'

import React from 'react'
import { motion } from 'framer-motion'
import * as Accordion from '@radix-ui/react-accordion'
import { ChevronDown, Hash } from 'lucide-react'

const FAQS = [
  {
    q: "Who is DEVOCEAN for?",
    a: "DEVOCEAN is built exclusively for tech builders — software engineers, designers, DevOps, data scientists, and any professional from our 27 supported tech domains who want to find reliable collaborators for their next project."
  },
  {
    q: "Is it free to start?",
    a: "Yes, entirely free. The free tier gives you a professional profile, the ability to browse all domains, upload 3 portfolio projects, and join unlimited teams. You only need PRO for advanced workspace ownership and high-volume requests."
  },
  {
    q: "How does the pricing work for developers and workspaces?",
    a: "We offer clear, transparent pricing. The Pro Developer tier is just ₹99/month, which unlocks advanced profile features and higher visibility. If you want to create and manage your own workspace to host projects and invite collaborators, it is ₹399/month. You can cancel these subscriptions at any time."
  },
  {
    q: "Can I join a workspace for free?",
    a: "Yes! Joining existing workspaces as a collaborator or team member is entirely free. The ₹399/month fee applies only if you want to create and own your own workspace to lead a project."
  },
  {
    q: "What happens if I miss a payment for my workspace?",
    a: "If your workspace subscription payment is missed, the workspace will transition into a read-only mode. All your data, code, and chat history remain safely stored and viewable. Once the payment is renewed, full read/write access is instantly restored."
  },
  {
    q: "How is this different from LinkedIn or GitHub?",
    a: "LinkedIn is for resumes and networking. GitHub is for code hosting. DEVOCEAN is specifically designed for team formation and project building. We bridge the gap by allowing you to find builders based on specific project needs, spin up encrypted environments, and actually build together."
  }
]

export function FAQSection() {
  return (
    <section className="w-full bg-black py-20 sm:py-32 px-6 relative overflow-hidden">
      {/* Oblique Gradient */}
      <div className="absolute inset-0 bg-gradient-to-tr from-green-500/10 via-black to-pink-500/10 pointer-events-none" />

      <div className="max-w-7xl mx-auto relative z-10 grid grid-cols-1 lg:grid-cols-[1fr_1.5fr] gap-10 lg:gap-24 items-start">
        
        {/* Left Column: Titles */}
        <div className="flex flex-col items-center text-center lg:items-start lg:text-left lg:sticky lg:top-24 mb-10 lg:mb-0">
          <motion.div 
            initial={{ opacity: 0, y: 10 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-blue-500/10 text-blue-400 text-[10px] font-lexend font-medium mb-4 sm:mb-6 mt-4 lg:mt-0"
          >
            <Hash className="w-3 h-3" />
            Frequently asked questions
          </motion.div>
          
          <motion.h2 
            initial={{ opacity: 0, y: 10 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ delay: 0.1 }}
            className="font-lexend font-bold text-[28px] sm:text-[36px] md:text-[52px] leading-[1.1] mb-6 bg-gradient-to-b from-white to-blue-400 bg-clip-text text-transparent"
          >
            Frequently asked questions
          </motion.h2>
          
          <motion.p 
            initial={{ opacity: 0, y: 10 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ delay: 0.2 }}
            className="text-zinc-400 font-lexend text-sm max-w-sm leading-relaxed"
          >
            Choose a plan that fits your business needs and budget. No hidden fees, no surprises—just straightforward pricing for powerful collaboration management.
          </motion.p>
        </div>

        {/* Right Column: Accordions */}
        <div className="w-full">
          <Accordion.Root type="single" collapsible className="w-full space-y-4" defaultValue="item-0">
            {FAQS.map((faq, index) => (
              <Accordion.Item 
                key={index} 
                value={`item-${index}`}
                className="group relative overflow-hidden rounded-2xl bg-white/[0.02] border border-white/5 data-[state=open]:bg-white/[0.04] transition-all duration-300"
              >
                <Accordion.Header className="flex">
                  <Accordion.Trigger className="flex flex-1 items-center justify-between p-6 font-lexend text-sm text-white transition-all outline-none text-left">
                    <span className="font-medium pr-8 leading-snug">{faq.q}</span>
                    <div className="w-8 h-8 rounded-full bg-blue-500 flex items-center justify-center shrink-0 group-data-[state=open]:rotate-180 transition-all duration-500 shadow-lg shadow-blue-500/20">
                      <ChevronDown className="w-4 h-4 text-white" />
                    </div>
                  </Accordion.Trigger>
                </Accordion.Header>

                <Accordion.Content className="overflow-hidden text-zinc-400 font-lexend text-sm leading-relaxed data-[state=closed]:animate-slideUp data-[state=open]:animate-slideDown">
                  <div className="px-6 pb-6 pr-16">{faq.a}</div>
                </Accordion.Content>
              </Accordion.Item>
            ))}
          </Accordion.Root>
        </div>

      </div>
    </section>
  )
}


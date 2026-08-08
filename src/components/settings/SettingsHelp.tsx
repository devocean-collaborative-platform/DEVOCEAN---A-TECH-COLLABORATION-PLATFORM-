'use client'

import { HelpCircle, ExternalLink, Mail, MessageSquare } from 'lucide-react'
import { useState } from 'react'
import { cn } from '@/lib/utils/cn'
import { ChevronDown } from 'lucide-react'

const FAQS = [
  {
    question: "How does the DEVOCEAN Pro subscription work?",
    answer: "DEVOCEAN Pro is a monthly subscription that gives you priority placement in search, 20 collaboration skips per month, and allows you to upload up to 5 projects per month. You can cancel at any time from the Billing page."
  },
  {
    question: "How do I edit my profile?",
    answer: "You can edit your identity, role, experience, and external links directly from this Settings page using the navigation sidebar."
  },
  {
    question: "What happens when I cancel my subscription?",
    answer: "Upon cancellation, your account is immediately demoted to the Free tier. Any existing projects and collaborations remain active, but you won't be able to initiate new ones until the next cycle if you've exceeded free limits."
  },
  {
    question: "Can I manage my notification preferences?",
    answer: "Yes, you can manage your email and push notification preferences in the Notifications section of the Settings page."
  }
]

export default function SettingsHelp() {
  const [openFaq, setOpenFaq] = useState<number | null>(0)

  return (
    <div className="space-y-6 md:space-y-8 animate-in fade-in duration-300 pb-20 md:pb-0">
      <div className="flex items-center gap-3 border-b border-white/10 pb-4">
        <div className="w-10 h-10 rounded-xl bg-blue-500/10 flex items-center justify-center">
          <HelpCircle className="w-5 h-5 text-blue-400" />
        </div>
        <div>
          <h2 className="text-xl font-bold text-foreground">Help & Support</h2>
          <p className="text-muted-foreground text-sm">Find answers and get in touch</p>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        <a href="mailto:support@DEVOCEAN.com" className="p-4 md:p-6 rounded-2xl bg-[var(--card-bg)] border border-[var(--card-border)] hover:border-brand-purple/50 transition-colors flex flex-col items-center text-center gap-3 group">
          <div className="w-12 h-12 rounded-full bg-brand-purple/10 flex items-center justify-center text-brand-purple group-hover:scale-110 transition-transform">
            <Mail className="w-6 h-6" />
          </div>
          <div>
            <h3 className="font-bold text-foreground">Email Support</h3>
            <p className="text-xs text-muted-foreground mt-1">Get help from our team within 24 hours.</p>
          </div>
        </a>

        <div className="p-4 md:p-6 rounded-2xl bg-[var(--card-bg)] border border-[var(--card-border)] flex flex-col items-center text-center gap-3 opacity-70">
          <div className="w-12 h-12 rounded-full bg-white/5 flex items-center justify-center text-white/50">
            <MessageSquare className="w-6 h-6" />
          </div>
          <div>
            <h3 className="font-bold text-foreground flex items-center gap-2 justify-center">Live Chat <span className="text-[10px] bg-white/10 px-2 py-0.5 rounded-full">Soon</span></h3>
            <p className="text-xs text-muted-foreground mt-1">Chat directly with our support team.</p>
          </div>
        </div>
        
        <a href="/api-docs" className="p-4 md:p-6 rounded-2xl bg-[var(--card-bg)] border border-[var(--card-border)] hover:border-[#00D4FF]/50 transition-colors flex flex-col items-center text-center gap-3 group">
          <div className="w-12 h-12 rounded-full bg-[#00D4FF]/10 flex items-center justify-center text-[#00D4FF] group-hover:scale-110 transition-transform">
            <ExternalLink className="w-6 h-6" />
          </div>
          <div>
            <h3 className="font-bold text-foreground">Documentation</h3>
            <p className="text-xs text-muted-foreground mt-1">Read our guides and API docs.</p>
          </div>
        </a>
      </div>

      <div className="mt-8">
        <h3 className="text-lg font-bold text-foreground mb-4">Frequently Asked Questions</h3>
        <div className="space-y-2">
          {FAQS.map((faq, idx) => (
            <div key={idx} className="border border-[var(--card-border)] rounded-xl overflow-hidden bg-[var(--sidebar-bg)]">
              <button 
                onClick={() => setOpenFaq(openFaq === idx ? null : idx)}
                className="w-full flex items-center justify-between p-4 text-left font-medium text-sm md:text-base text-foreground hover:bg-white/5 transition-colors gap-4"
              >
                {faq.question}
                <ChevronDown className={cn("w-4 h-4 shrink-0 transition-transform", openFaq === idx ? "rotate-180" : "rotate-0")} />
              </button>
              {openFaq === idx && (
                <div className="p-4 pt-0 text-xs md:text-sm text-muted-foreground leading-relaxed animate-in slide-in-from-top-2 duration-200">
                  {faq.answer}
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}


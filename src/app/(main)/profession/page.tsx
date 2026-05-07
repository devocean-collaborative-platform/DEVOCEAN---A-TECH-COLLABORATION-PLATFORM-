import React from 'react'
import Link from 'next/link'
import { DOMAINS } from '@/constants/domains'
import { motion } from 'framer-motion'
import { Badge } from '@/components/ui/Badge'
import { ChevronRight } from 'lucide-react'

export const metadata = {
  title: 'Browse Professions | DEVOCEAN',
  description: 'Explore various tech domains and find your perfect co-builder.',
}

export default function ProfessionIndexPage() {
  return (
    <div className="min-h-screen pt-24 pb-32 px-6 lg:px-12 max-w-7xl mx-auto">
      <div className="mb-12">
        <h1 className="font-lexend font-bold text-4xl mb-4 text-foreground">Browse Professions</h1>
        <p className="font-mona text-muted-foreground text-lg max-w-2xl">
          Select a domain to discover tech professionals specialized in the fields you need for your next project.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {DOMAINS.map((domain) => (
          <Link 
            key={domain.id} 
            href={`/profession/${domain.id}`}
            className="group relative bg-[var(--card-bg)] border border-[var(--card-border)] p-6 rounded-2xl hover:border-brand-purple/40 transition-all duration-300 hover:shadow-lg overflow-hidden flex flex-col justify-between"
          >
            {/* Background Accent Glow */}
            <div 
              className="absolute -top-12 -right-12 w-32 h-32 blur-[80px] opacity-[0.05] group-hover:opacity-[0.1] transition-opacity duration-500 rounded-full"
              style={{ backgroundColor: domain.accentColor }} 
            />

            <div>
              <div className="flex items-center gap-3 mb-4">
                <span className="text-3xl">{domain.icon}</span>
                <h3 className="font-lexend font-bold text-xl text-foreground group-hover:text-brand-purple transition-colors">
                  {domain.name}
                </h3>
              </div>
              
              <p className="font-mona text-sm text-muted-foreground mb-6 leading-relaxed">
                {domain.description}
              </p>

              <div className="flex flex-wrap gap-2 mb-8">
                {domain.subdomains.slice(0, 4).map((sub) => (
                  <Badge 
                    key={sub} 
                    variant="outline" 
                    className="text-[10px] py-0 px-2 font-jetbrains bg-white/5 border-white/10 text-muted-foreground"
                  >
                    {sub}
                  </Badge>
                ))}
                {domain.subdomains.length > 4 && (
                  <span className="text-[10px] text-dim font-jetbrains">+{domain.subdomains.length - 4} more</span>
                )}
              </div>
            </div>

            <div className="flex items-center justify-between mt-auto">
              <span className="text-xs font-lexend font-bold text-brand-purple opacity-0 group-hover:opacity-100 -translate-x-2 group-hover:translate-x-0 transition-all duration-300">
                Explore Domain
              </span>
              <ChevronRight className="w-5 h-5 text-muted-foreground group-hover:text-brand-purple transition-colors" />
            </div>
          </Link>
        ))}
      </div>
    </div>
  )
}


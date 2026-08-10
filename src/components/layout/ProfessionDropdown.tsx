'use client'

import React, { useState, useEffect } from 'react'
import Link from 'next/link'
import { motion, AnimatePresence } from 'framer-motion'
import { DOMAINS } from '@/constants/domains'
import Image from 'next/image'

interface ProfessionDropdownProps {
  isOpen: boolean;
  onMouseEnter: () => void;
  onMouseLeave: () => void;
}

// Map tech names to devicon SVGs. 
// Fallback logic inside the component handles unrecognized names.
const techToDeviconMap: Record<string, string> = {
  'React': 'react/react-original',
  'Vue.js': 'vuejs/vuejs-original',
  'Angular': 'angular/angular-original',
  'Svelte': 'svelte/svelte-original',
  'Next.js': 'nextjs/nextjs-original',
  'HTML/CSS/JS': 'javascript/javascript-original',
  'TypeScript': 'typescript/typescript-original',
  'Tailwind CSS': 'tailwindcss/tailwindcss-original',
  'Node.js': 'nodejs/nodejs-original',
  'Python/Django': 'python/python-original',
  'Java/Spring': 'java/java-original',
  'Go': 'go/go-original',
  'Ruby on Rails': 'ruby/ruby-original',
  'PHP/Laravel': 'php/php-original',
  'Rust': 'rust/rust-original',
  'GraphQL': 'graphql/graphql-plain',
  'Serverless': 'amazonwebservices/amazonwebservices-original-wordmark',
  'Docker': 'docker/docker-original',
  'Kubernetes': 'kubernetes/kubernetes-plain',
  'AWS': 'amazonwebservices/amazonwebservices-original-wordmark',
  'Google Cloud': 'googlecloud/googlecloud-original',
  'Microsoft Azure': 'azure/azure-original',
  'Figma': 'figma/figma-original',
  'iOS/Swift': 'swift/swift-original',
  'Android/Kotlin': 'kotlin/kotlin-original',
  'React Native': 'react/react-original',
  'Flutter': 'flutter/flutter-original',
  'Pandas/NumPy': 'pandas/pandas-original',
  'Jupyter': 'jupyter/jupyter-original',
  'Apache Spark': 'apachespark/apachespark-original',
  'TensorFlow': 'tensorflow/tensorflow-original',
  'PyTorch': 'pytorch/pytorch-original',
  'C#': 'csharp/csharp-original',
  'C++': 'cplusplus/cplusplus-original',
  'C/C++': 'c/c-original',
  'Unity': 'unity/unity-original',
  'Unreal Engine': 'unrealengine/unrealengine-original',
  'Godot': 'godot/godot-original',
  'Solidity': 'solidity/solidity-original',
  'Ethereum': 'ethereum/ethereum-original',
}

export function ProfessionDropdown({ isOpen, onMouseEnter, onMouseLeave }: ProfessionDropdownProps) {
  // Default to frontend-development on mount
  const [activeDomainSlug, setActiveDomainSlug] = useState('frontend-development')
  const [isMounted, setIsMounted] = useState(false)

  useEffect(() => {
    setIsMounted(true)
  }, [])

  if (!isMounted) return null

  const activeDomain = DOMAINS.find(d => d.id === activeDomainSlug) || DOMAINS[0]

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0, scale: 0.97, y: 10 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.97, y: 10 }}
          transition={{ duration: 0.15, ease: 'easeOut' }}
          onMouseEnter={onMouseEnter}
          onMouseLeave={onMouseLeave}
          className="absolute top-full left-1/2 -translate-x-1/2 pt-6 w-[800px] z-50 text-white"
        >
          <div className="bg-[rgba(10,10,10,0.97)] border border-[rgba(255,255,255,0.09)] rounded-[14px] backdrop-blur-[20px] shadow-2xl flex overflow-hidden">
            {/* LEFT: Scrollable Domain List */}
          <div className="w-[300px] border-r border-[rgba(255,255,255,0.05)] bg-[#050505]/50 flex flex-col max-h-[500px]">
            <div className="p-4 border-b border-[rgba(255,255,255,0.05)]">
              <h3 className="font-lexend font-semibold text-sm text-white/80 tracking-wide uppercase">Domains</h3>
            </div>
            
            <div data-lenis-prevent="true" className="overflow-y-auto flex-1 p-2 custom-scrollbar">
              {DOMAINS.map((domain) => (
                <Link
                  key={domain.id}
                  href={`/profession/${domain.id}`}
                  prefetch={true}
                  onMouseEnter={() => setActiveDomainSlug(domain.id)}
                  className="flex items-center gap-3 w-full p-3 rounded-lg transition-all duration-200 group"
                  style={{
                    backgroundColor: activeDomainSlug === domain.id ? `${domain.accentColor}15` : 'transparent',
                    borderLeft: activeDomainSlug === domain.id ? `2px solid ${domain.accentColor}` : '2px solid transparent',
                  }}
                >
                  <span className="text-lg opacity-80 group-hover:opacity-100">{domain.icon}</span>
                  <span 
                    className="font-mona text-sm font-medium transition-colors"
                    style={{
                      color: activeDomainSlug === domain.id ? domain.accentColor : 'rgba(255,255,255,0.7)',
                    }}
                  >
                    {domain.name}
                  </span>
                </Link>
              ))}
            </div>
          </div>

          {/* RIGHT: Tech Stack Icons Grid */}
          <div className="flex-1 p-8 flex flex-col bg-gradient-to-br from-transparent to-black/40">
            <div className="mb-6">
              <h2 className="font-lexend text-2xl font-bold mb-2 flex items-center gap-2">
                <span style={{ color: activeDomain.accentColor }}>{activeDomain.name}</span>
              </h2>
              <p className="font-mona text-sm text-white/50">{activeDomain.description}</p>
            </div>

            <div className="grid grid-cols-4 gap-6 mt-4">
              {activeDomain.subdomains.map((tech) => {
                // Using devicon CDN. If mapping doesn't exist, we fallback to a generic text chip.
                const deviconPath = techToDeviconMap[tech]

                return (
                  <Link
                    key={tech}
                    href={`/profession/${activeDomain.id}?sub=${encodeURIComponent(tech)}`}
                    prefetch={true}
                    className="flex flex-col items-center justify-center gap-3 p-4 rounded-xl border border-transparent hover:border-white/10 hover:bg-white/[0.02] transition-all duration-300 group"
                  >
                    {deviconPath ? (
                      <div className="relative w-12 h-12 flex items-center justify-center opacity-50 grayscale transition-all duration-300 group-hover:opacity-100 group-hover:grayscale-0 group-hover:scale-110 drop-shadow-none group-hover:drop-shadow-[0_0_15px_rgba(255,255,255,0.2)]">
                        <Image
                          src={`https://cdn.jsdelivr.net/gh/devicons/devicon@latest/icons/${deviconPath}.svg`}
                          fill
                          alt={tech}
                          className="object-contain"
                          unoptimized // SVGs from devicon don't need next/image optimization strictly
                        />
                      </div>
                    ) : (
                      <div className="w-12 h-12 rounded-lg bg-white/5 border border-white/10 flex items-center justify-center opacity-50 transition-all duration-300 group-hover:opacity-100 group-hover:scale-110 group-hover:border-white/30 group-hover:bg-white/10">
                        <span className="font-lexend font-bold text-lg">{tech.charAt(0)}</span>
                      </div>
                    )}
                    <span className="font-mona text-xs text-center text-white/50 group-hover:text-white/90 transition-colors">
                      {tech}
                    </span>
                  </Link>
                )
              })}
            </div>
            
            <div className="mt-auto pt-8 flex justify-end">
              <Link 
                href={`/profession/${activeDomain.id}`}
                prefetch={true}
                className="text-sm font-mona font-medium flex items-center gap-1 hover:gap-2 transition-all"
                style={{ color: activeDomain.accentColor }}
              >
                Explore {activeDomain.name} <span>→</span>
              </Link>
            </div>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}


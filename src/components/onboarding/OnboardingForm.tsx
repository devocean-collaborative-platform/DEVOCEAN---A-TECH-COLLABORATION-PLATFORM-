'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { motion, AnimatePresence } from 'framer-motion'
import { DOMAINS } from '@/constants/domains'
import { useUserStore } from '@/store/useUserStore'
import { useAuth } from '@/hooks/useAuth'
import { Logo } from '../ui/Logo'

interface Props {
  initialName: string
  initialUsername: string
}

export default function OnboardingForm({ initialName, initialUsername }: Props) {
  const router = useRouter()
  const { refetchProfile } = useAuth()
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({})

  const [formData, setFormData] = useState({
    full_name: initialName,
    username: initialUsername,
    user_role: '', // 'developer' or 'client'
    current_status: 'open',
    primary_domain: '',
    primary_profession: '',
    company_name: '',
    industry: '',
    tagline: '',
    discovered_via: '',
  })

  // Find subdomains based on selected domain
  const selectedDomainObj = DOMAINS.find(d => d.name === formData.primary_domain)
  const availableProfessions = selectedDomainObj ? selectedDomainObj.subdomains : []

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    let value = e.target.value
    
    // Auto-normalize username: lowercase, no spaces, remove @
    if (e.target.name === 'username') {
      value = value.toLowerCase().replace(/\s+/g, '-').replace(/@/g, '')
    }

    setFormData((prev) => ({ ...prev, [e.target.name]: value }))
    
    // Clear field error when user starts typing
    if (fieldErrors[e.target.name]) {
      setFieldErrors(prev => {
        const next = { ...prev }
        delete next[e.target.name]
        return next
      })
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!formData.user_role) {
      setError("Please select a role to continue")
      return
    }

    setIsSubmitting(true)
    setError(null)

    try {
      setFieldErrors({})
      const res = await fetch('/api/onboarding', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(formData),
      })

      const data = await res.json()

      if (!res.ok) {
        if (data.issues) {
          setFieldErrors(data.issues)
        }
        throw new Error(data.message || data.error || 'Failed to complete onboarding')
      }

      // ── CRITICAL: Synchronize State Immediately ──
      // Instead of waiting for a background refetch (which might be delayed or cached),
      // we update the global store with the fresh profile returned by the API.
      // This ensures RoleGuard sees the 'onboarding_done: true' state INSTANTLY.
      if (data.user) {
        useUserStore.getState().setProfile(data.user)
        useUserStore.getState().setHasFetchedProfile(true)
      }

      // Fallback refetch to ensure all secondary state (notifications, etc) is synced
      void refetchProfile()

      // ── CRITICAL: Full Page Redirect ──
      // Using window.location.href instead of router.push ensures a clean slate.
      // This wipes any stale Zustand state and forces a fresh load from the database,
      // definitively breaking any potential client-side redirection loops.
      if (formData.user_role === 'client') {
        window.location.href = '/client-portal'
      } else {
        window.location.href = '/profile'
      }
    } catch (err: any) {
      setError(err.message)
      setIsSubmitting(false)
      // Scroll to top to see error
      window.scrollTo({ top: 0, behavior: 'smooth' })
    }
  }

  return (
    <div className="w-full max-w-4xl mx-auto px-0 py-2">
      {/* Step Indicator */}
      <div className="flex items-center justify-between mb-6 sm:mb-8 relative px-4">
        <div className="absolute left-0 right-0 top-1/2 w-full h-px bg-white/5 -z-10" />
        
        <div className="flex flex-col items-center gap-1.5 sm:gap-2">
          <div className={`w-7 h-7 sm:w-8 h-8 rounded-full flex items-center justify-center text-[10px] sm:text-xs font-bold border-2 transition-all ${!formData.user_role ? 'border-blue-500 bg-blue-500 text-white shadow-[0_0_10px_rgba(59,130,246,0.3)]' : 'border-green-500 bg-green-500 text-white'}`}>
            {formData.user_role ? (
              <svg className="w-4 h-4 sm:w-5 sm:h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" /></svg>
            ) : "1"}
          </div>
          <span className={`text-[8px] sm:text-[10px] font-bold uppercase tracking-wider ${!formData.user_role ? 'text-blue-400' : 'text-green-400'}`}>Role Selection</span>
        </div>

        <div className="flex flex-col items-center gap-1.5 sm:gap-2">
          <div className={`w-7 h-7 sm:w-8 h-8 rounded-full flex items-center justify-center text-[10px] sm:text-xs font-bold border-2 transition-all ${formData.user_role ? 'border-blue-500 bg-blue-500 text-white shadow-[0_0_10px_rgba(59,130,246,0.3)]' : 'border-white/10 bg-[#0A0A0A] text-gray-500'}`}>
            2
          </div>
          <span className={`text-[8px] sm:text-[10px] font-bold uppercase tracking-wider ${formData.user_role ? 'text-blue-400' : 'text-gray-500'}`}>Profile Details</span>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6 sm:space-y-8">
        {error && (
          <motion.div 
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            className="p-3 sm:p-4 bg-red-500/10 border border-red-500/20 text-red-400 rounded-xl sm:rounded-2xl text-xs sm:text-sm font-medium flex items-center gap-3"
          >
            <div className="w-2 h-2 rounded-full bg-red-500 animate-pulse" />
            {error}
          </motion.div>
        )}

        <AnimatePresence mode="wait">
          {!formData.user_role ? (
            <motion.div
              key="step1"
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 20 }}
              className="space-y-6 sm:space-y-8"
            >
              <div className="flex flex-col items-center gap-2 sm:gap-3 text-center">
                <Logo size="md" />
                <p className="text-gray-400 text-[10px] sm:text-xs font-mona">Choose how you&apos;ll participate in our ecosystem.</p>
              </div>
              
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-6">
                <button
                  type="button"
                  onClick={() => setFormData(prev => ({ ...prev, user_role: 'developer' }))}
                  className="group relative p-4 sm:p-6 bg-[#0A0A0A] border border-white/5 rounded-xl sm:rounded-2xl text-left transition-all hover:border-blue-500/50 hover:bg-blue-500/5 hover:translate-y-[-2px] active:scale-95"
                >
                  <div className="space-y-3 sm:space-y-4">
                    <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-lg sm:rounded-xl bg-blue-500/10 flex items-center justify-center text-blue-400 group-hover:bg-blue-500/20 transition-colors">
                      <svg className="w-5 h-5 sm:w-6 sm:h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 20l4-16m4 4l4 4-4 4M6 16l-4-4 4-4" />
                      </svg>
                    </div>
                    <div>
                      <h3 className="text-xs sm:text-sm font-bold text-white mb-0.5 sm:mb-1">Developer</h3>
                      <p className="text-gray-400 text-[10px] sm:text-[11px] leading-relaxed">Build, contribute, and collaborate on world-class projects while building your reputation.</p>
                    </div>
                    <div className="flex items-center text-blue-400 font-bold text-[9px] sm:text-[10px]">
                      Select Developer <svg className="w-2.5 h-2.5 sm:w-3 sm:h-3 ml-1.5 sm:ml-2 group-hover:translate-x-1 transition-transform" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M9 5l7 7-7 7" /></svg>
                    </div>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setFormData(prev => ({ ...prev, user_role: 'client' }))}
                  className="group relative p-4 sm:p-6 bg-[#0A0A0A] border border-white/5 rounded-xl sm:rounded-2xl text-left transition-all hover:border-purple-500/50 hover:bg-purple-500/5 hover:translate-y-[-2px] active:scale-95"
                >
                  <div className="space-y-3 sm:space-y-4">
                    <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-lg sm:rounded-xl bg-purple-500/10 flex items-center justify-center text-purple-400 group-hover:bg-purple-500/20 transition-colors">
                      <svg className="w-5 h-5 sm:w-6 sm:h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 13.255A23.931 23.931 0 0112 15c-3.183 0-6.22-.62-9-1.745M16 6V4a2 2 0 00-2-2h-4a2 2 0 00-2 2v2m4 6h.01M5 20h14a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                      </svg>
                    </div>
                    <div>
                      <h3 className="text-xs sm:text-sm font-bold text-white mb-0.5 sm:mb-1">Client / Founder</h3>
                      <p className="text-gray-400 text-[10px] sm:text-[11px] leading-relaxed">Source top-tier engineering talent, manage teams, and ship your vision faster than ever.</p>
                    </div>
                    <div className="flex items-center text-purple-400 font-bold text-[9px] sm:text-[10px]">
                      Select Client <svg className="w-2.5 h-2.5 sm:w-3 sm:h-3 ml-1.5 sm:ml-2 group-hover:translate-x-1 transition-transform" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M9 5l7 7-7 7" /></svg>
                    </div>
                  </div>
                </button>
              </div>
            </motion.div>
          ) : (
            <motion.div
              key="step2"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              className="space-y-6 sm:space-y-8"
            >
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-sm sm:text-base font-bold text-white">Profile Details</h2>
                  <p className="text-gray-400 text-[9px] sm:text-[10px] mt-0.5 sm:mt-1">Setting up your {formData.user_role} identity.</p>
                </div>
                <button 
                  type="button"
                  onClick={() => setFormData(prev => ({ ...prev, user_role: '' }))}
                  className="px-2.5 py-1.5 sm:px-3 sm:py-1.5 bg-white/5 hover:bg-white/10 border border-white/10 rounded-lg text-[10px] sm:text-xs text-gray-300 transition-colors flex items-center gap-1 sm:gap-1.5 font-medium"
                >
                  <svg className="w-3 h-3 sm:w-3.5 sm:h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M15 19l-7-7 7-7" /></svg>
                  <span className="inline sm:hidden">Back</span>
                  <span className="hidden sm:inline">Change Role</span>
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 sm:gap-4">
                {/* Common Fields */}
                <div className="space-y-1.5">
                  <label className="text-[9px] sm:text-[10px] font-bold text-gray-500 uppercase tracking-widest">Full Name</label>
                  <input
                    type="text"
                    name="full_name"
                    value={formData.full_name}
                    onChange={handleChange}
                    required
                    className={`w-full bg-[#0A0A0A] border ${fieldErrors.full_name ? 'border-red-500/50' : 'border-white/5'} text-white rounded-lg sm:rounded-xl px-3 sm:px-4 py-2 sm:py-2.5 focus:outline-none focus:border-blue-500/50 transition-all text-[11px] sm:text-xs`}
                    placeholder="Your legal name"
                  />
                  {fieldErrors.full_name && <p className="text-[9px] sm:text-[10px] text-red-500 font-medium">{fieldErrors.full_name[0]}</p>}
                </div>

                <div className="space-y-1.5">
                  <label className="text-[9px] sm:text-[10px] font-bold text-gray-500 uppercase tracking-widest">Username</label>
                  <div className="relative">
                    <span className="absolute left-3 sm:left-4 top-1/2 -translate-y-1/2 text-gray-500 text-[11px] sm:text-xs">@</span>
                    <input
                      type="text"
                      name="username"
                      value={formData.username}
                      onChange={handleChange}
                      required
                      className={`w-full bg-[#0A0A0A] border ${fieldErrors.username ? 'border-red-500/50' : 'border-white/5'} text-white rounded-lg sm:rounded-xl pl-6 sm:pl-8 pr-3 sm:pr-4 py-2 sm:py-2.5 focus:outline-none focus:border-blue-500/50 transition-all text-[11px] sm:text-xs`}
                      placeholder="username"
                    />
                  </div>
                  {fieldErrors.username && <p className="text-[9px] sm:text-[10px] text-red-500 font-medium">{fieldErrors.username[0]}</p>}
                </div>

                {/* Developer Path */}
                {formData.user_role === 'developer' && (
                  <>
                    <div className="space-y-1.5">
                      <label className="text-[9px] sm:text-[10px] font-bold text-gray-500 uppercase tracking-widest">Primary Domain</label>
                      <select
                        name="primary_domain"
                        value={formData.primary_domain}
                        onChange={(e) => setFormData((prev) => ({ ...prev, primary_domain: e.target.value, primary_profession: '' }))}
                        required
                        className="w-full bg-[#0A0A0A] border border-white/5 text-white rounded-lg sm:rounded-xl px-3 sm:px-4 py-2 sm:py-2.5 focus:outline-none focus:border-blue-500/50 transition-all text-[11px] sm:text-xs appearance-none"
                      >
                        <option value="">Select Domain</option>
                        {DOMAINS.map((d) => <option key={d.name} value={d.name}>{d.name}</option>)}
                      </select>
                    </div>

                    <div className="space-y-1.5">
                      <label className="text-[9px] sm:text-[10px] font-bold text-gray-500 uppercase tracking-widest">Specialization</label>
                      <select
                        name="primary_profession"
                        value={formData.primary_profession}
                        onChange={handleChange}
                        required
                        disabled={!formData.primary_domain}
                        className="w-full bg-[#0A0A0A] border border-white/5 text-white rounded-lg sm:rounded-xl px-3 sm:px-4 py-2 sm:py-2.5 focus:outline-none focus:border-blue-500/50 transition-all text-[11px] sm:text-xs appearance-none disabled:opacity-30"
                      >
                        <option value="">Select Specialization</option>
                        {availableProfessions.map((p) => <option key={p} value={p}>{p}</option>)}
                      </select>
                    </div>

                    <div className="md:col-span-2 space-y-1.5">
                      <label className="text-[9px] sm:text-[10px] font-bold text-gray-500 uppercase tracking-widest">Current Status</label>
                      <select
                        name="current_status"
                        value={formData.current_status}
                        onChange={handleChange}
                        className="w-full bg-[#0A0A0A] border border-white/5 text-white rounded-lg sm:rounded-xl px-3 sm:px-4 py-2 sm:py-2.5 focus:outline-none focus:border-blue-500/50 transition-all text-[11px] sm:text-xs appearance-none"
                      >
                        <option value="open">Open for New Work</option>
                        <option value="in_team">Active in a Team</option>
                        <option value="busy">Busy / Unavailable</option>
                      </select>
                    </div>
                  </>
                )}

                {/* Client Path */}
                {formData.user_role === 'client' && (
                  <>
                    <div className="space-y-1.5">
                      <label className="text-[9px] sm:text-[10px] font-bold text-gray-500 uppercase tracking-widest">Company / Brand Name</label>
                      <input
                        type="text"
                        name="company_name"
                        value={formData.company_name}
                        onChange={handleChange}
                        required
                        className="w-full bg-[#0A0A0A] border border-white/5 text-white rounded-lg sm:rounded-xl px-3 sm:px-4 py-2 sm:py-2.5 focus:outline-none focus:border-blue-500/50 transition-all text-[11px] sm:text-xs"
                        placeholder="e.g. DEVOCEAN Labs"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <label className="text-[9px] sm:text-[10px] font-bold text-gray-500 uppercase tracking-widest">Industry</label>
                      <input
                        type="text"
                        name="industry"
                        value={formData.industry}
                        onChange={handleChange}
                        required
                        className="w-full bg-[#0A0A0A] border border-white/5 text-white rounded-lg sm:rounded-xl px-3 sm:px-4 py-2 sm:py-2.5 focus:outline-none focus:border-blue-500/50 transition-all text-[11px] sm:text-xs"
                        placeholder="e.g. Fintech, AI, Web3"
                      />
                    </div>

                    <div className="md:col-span-2 space-y-1.5">
                      <label className="text-[9px] sm:text-[10px] font-bold text-gray-500 uppercase tracking-widest">Your Position</label>
                      <input
                        type="text"
                        name="primary_profession"
                        value={formData.primary_profession}
                        onChange={handleChange}
                        required
                        className="w-full bg-[#0A0A0A] border border-white/5 text-white rounded-lg sm:rounded-xl px-3 sm:px-4 py-2 sm:py-2.5 focus:outline-none focus:border-blue-500/50 transition-all text-[11px] sm:text-xs"
                        placeholder="e.g. Founder, Technical Recruiter"
                      />
                    </div>
                  </>
                )}

                {/* Tagline */}
                <div className="md:col-span-2 space-y-1.5">
                  <label className="text-[9px] sm:text-[10px] font-bold text-gray-500 uppercase tracking-widest">Bio / Tagline (Optional)</label>
                  <input
                    type="text"
                    name="tagline"
                    value={formData.tagline}
                    onChange={handleChange}
                    maxLength={120}
                    className="w-full bg-[#0A0A0A] border border-white/5 text-white rounded-lg sm:rounded-xl px-3 sm:px-4 py-2 sm:py-2.5 focus:outline-none focus:border-blue-500/50 transition-all text-[11px] sm:text-xs"
                    placeholder="Describe yourself in a few words..."
                  />
                  <div className="flex justify-end">
                    <span className={`text-[8px] sm:text-[9px] font-bold ${formData.tagline.length > 100 ? 'text-orange-400' : 'text-gray-600'}`}>
                      {formData.tagline.length} / 120
                    </span>
                  </div>
                </div>

                <div className="md:col-span-2 space-y-1.5">
                  <label className="text-[9px] sm:text-[10px] font-bold text-gray-500 uppercase tracking-widest">How did you find us?</label>
                  <select
                    name="discovered_via"
                    value={formData.discovered_via}
                    onChange={handleChange}
                    required
                    className="w-full bg-[#0A0A0A] border border-white/5 text-white rounded-lg sm:rounded-xl px-3 sm:px-4 py-2 sm:py-2.5 focus:outline-none focus:border-blue-500/50 transition-all text-[11px] sm:text-xs appearance-none"
                  >
                    <option value="">Choose one...</option>
                    <option value="search">Google Search</option>
                    <option value="social_media">X / Twitter / LinkedIn</option>
                    <option value="friend">Personal Referral</option>
                    <option value="other">Other</option>
                  </select>
                </div>
              </div>

              <div className="pt-2 sm:pt-4">
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="w-full h-10 sm:h-11 bg-gradient-to-r from-blue-600 via-indigo-600 to-purple-600 hover:from-blue-500 hover:to-purple-500 text-white font-bold text-xs sm:text-sm rounded-lg sm:rounded-xl shadow-[0_0_20px_rgba(79,70,229,0.2)] transition-all hover:scale-[1.01] active:scale-[0.99] disabled:opacity-50 flex items-center justify-center gap-3 group"
                >
                  {isSubmitting ? (
                    <>
                      <svg className="animate-spin h-4 w-4 sm:h-5 sm:w-5 text-white" fill="none" viewBox="0 0 24 24">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                      </svg>
                      Setting up your profile...
                    </>
                  ) : (
                    <>
                      Dive into <Logo size="sm" className="inline-flex ml-1 sm:ml-1.5" />
                      <svg className="w-4 h-4 sm:w-5 sm:h-5 group-hover:translate-x-1.5 transition-transform" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M13 7l5 5m0 0l-5 5m5-5H6" /></svg>
                    </>
                  )}
                </button>
                <p className="text-center text-[8px] sm:text-[9px] text-gray-600 font-bold mt-3 sm:mt-4 uppercase tracking-widest">
                  Secure Data Transmission • End-to-End Encryption
                </p>

                {/* First-time login notice — only visible while submitting */}
                {isSubmitting && (
                  <motion.div
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.4, duration: 0.5 }}
                    className="mt-4 flex items-start gap-2.5 bg-amber-500/8 border border-amber-500/20 rounded-xl px-4 py-3"
                  >
                    <span className="text-amber-400 text-base mt-0.5">⏳</span>
                    <p className="text-amber-300/80 text-[11px] sm:text-[12px] leading-relaxed">
                      <span className="font-semibold text-amber-300">First time? Hang tight!</span>
                      {' '}Setting up a new account usually takes{' '}
                      <span className="font-semibold">15–20 seconds</span>{' '}as we prepare your workspace.
                      This wait only happens once.
                    </p>
                  </motion.div>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </form>
    </div>
  )
}

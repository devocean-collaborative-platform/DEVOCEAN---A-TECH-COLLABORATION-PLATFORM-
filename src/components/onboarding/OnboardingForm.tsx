'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { motion } from 'framer-motion'
import { DOMAINS } from '@/constants/domains'

interface Props {
  initialName: string
  initialUsername: string
}

export default function OnboardingForm({ initialName, initialUsername }: Props) {
  const router = useRouter()
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({})

  const [formData, setFormData] = useState({
    full_name: initialName,
    username: initialUsername,
    user_role: '',
    current_status: 'open',
    primary_domain: '',
    primary_profession: '',
    tagline: '',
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

      router.push('/home')
      router.refresh()
    } catch (err: any) {
      setError(err.message)
      setIsSubmitting(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {error && (
        <div className="p-4 bg-red-500/10 border border-red-500/20 text-red-400 rounded-xl text-sm font-medium">
          {error}
        </div>
      )}

      {/* Row 1 */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="space-y-2">
          <label className="text-sm font-medium text-gray-300">Full Name</label>
          <input
            type="text"
            name="full_name"
            value={formData.full_name}
            onChange={handleChange}
            required
            className={`w-full bg-[#111111] border ${fieldErrors.full_name ? 'border-red-500/50' : 'border-white/10'} text-white rounded-xl px-4 py-3 focus:outline-none focus:ring-2 focus:ring-blue-500/50 transition-all`}
            placeholder="John Doe"
          />
          {fieldErrors.full_name && (
            <p className="text-xs text-red-500 mt-1">{fieldErrors.full_name[0]}</p>
          )}
        </div>
        <div className="space-y-2">
          <label className="text-sm font-medium text-gray-300">Username</label>
          <input
            type="text"
            name="username"
            value={formData.username}
            onChange={handleChange}
            required
            pattern="^[a-z0-9_-]+$"
            title="Only lowercase, numbers, underscores, or hyphens allowd."
            className={`w-full bg-[#111111] border ${fieldErrors.username ? 'border-red-500/50' : 'border-white/10'} text-white rounded-xl px-4 py-3 focus:outline-none focus:ring-2 focus:ring-blue-500/50 transition-all`}
            placeholder="johndoe"
          />
          {fieldErrors.username && (
            <p className="text-xs text-red-500 mt-1">{fieldErrors.username[0]}</p>
          )}
        </div>
      </div>

      {/* Row 2 */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="space-y-2">
          <label className="text-sm font-medium text-gray-300">Primary Domain</label>
          <select
            name="primary_domain"
            value={formData.primary_domain}
            onChange={(e) => {
              // Reset profession when domain changes
              setFormData((prev) => ({ ...prev, primary_domain: e.target.value, primary_profession: '' }))
            }}
            required
            className="w-full bg-[#111111] border border-white/10 text-white rounded-xl px-4 py-3 focus:outline-none focus:ring-2 focus:ring-blue-500/50 transition-all appearance-none"
          >
            <option value="" disabled>Select your field</option>
            {DOMAINS.map(domain => (
              <option key={domain.id} value={domain.name}>{domain.name}</option>
            ))}
          </select>
        </div>
        <div className="space-y-2">
          <label className="text-sm font-medium text-gray-300">Primary Profession</label>
          <select
            name="primary_profession"
            value={formData.primary_profession}
            onChange={handleChange}
            required
            disabled={!formData.primary_domain}
            className="w-full bg-[#111111] border border-white/10 text-white rounded-xl px-4 py-3 focus:outline-none focus:ring-2 focus:ring-blue-500/50 transition-all appearance-none disabled:opacity-50"
          >
            <option value="" disabled>Select your profession</option>
            {availableProfessions.map(prof => (
              <option key={prof} value={prof}>{prof}</option>
            ))}
          </select>
        </div>
      </div>

      {/* Row 3 */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="space-y-2">
          <label className="text-sm font-medium text-gray-300">Your Role</label>
          <select
            name="user_role"
            value={formData.user_role}
            onChange={handleChange}
            required
            className={`w-full bg-[#111111] border ${fieldErrors.user_role ? 'border-red-500/50' : 'border-white/10'} text-white rounded-xl px-4 py-3 focus:outline-none focus:ring-2 focus:ring-blue-500/50 transition-all appearance-none`}
          >
            <option value="" disabled>Select your role</option>
            <option value="developer">Developer / Creator</option>
            <option value="client">Client / Hiring</option>
          </select>
          {fieldErrors.user_role && (
            <p className="text-xs text-red-500 mt-1">{fieldErrors.user_role[0]}</p>
          )}
        </div>
        <div className="space-y-2">
          <label className="text-sm font-medium text-gray-300">Current Status</label>
          <select
            name="current_status"
            value={formData.current_status}
            onChange={handleChange}
            required
            className="w-full bg-[#111111] border border-white/10 text-white rounded-xl px-4 py-3 focus:outline-none focus:ring-2 focus:ring-blue-500/50 transition-all appearance-none"
          >
            <option value="open">Open to Work</option>
            <option value="in_team">Looking for Team / Already in Team</option>
            <option value="busy">Busy / Not looking</option>
          </select>
        </div>
        <div className="space-y-2">
          <label className="text-sm font-medium text-gray-300">Tagline (Optional)</label>
          <input
            type="text"
            name="tagline"
            value={formData.tagline}
            onChange={handleChange}
            maxLength={120}
            className="w-full bg-[#111111] border border-white/10 text-white rounded-xl px-4 py-3 focus:outline-none focus:ring-2 focus:ring-blue-500/50 transition-all"
            placeholder="Short, catchy description..."
          />
        </div>
      </div>

      <div className="pt-6">
        <button
          type="submit"
          disabled={isSubmitting}
          className="w-full bg-white text-black font-semibold rounded-xl px-4 py-3.5 hover:bg-gray-200 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
        >
          {isSubmitting ? (
            <>
              <motion.div
                animate={{ rotate: 360 }}
                transition={{ duration: 1, repeat: Infinity, ease: 'linear' }}
                className="w-5 h-5 border-2 border-black/20 border-t-black rounded-full"
              />
              <span>Setting up your profile...</span>
            </>
          ) : (
            <span>Complete Setup</span>
          )}
        </button>
      </div>
    </form>
  )
}


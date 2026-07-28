'use client'

import React, { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Github, Linkedin, Globe } from 'lucide-react'
import { toast } from 'sonner'
import { SectionBlock, Field, SaveBar } from './SettingsIdentityForm'

interface Profile {
  github_url: string | null
  linkedin_url: string | null
  portfolio_url: string | null
  twitter_url: string | null
  leetcode_url?: string | null
}

export default function SettingsSocialForm({ profile }: { profile: Profile }) {
  const [form, setForm] = useState({
    github_url: profile.github_url || '',
    linkedin_url: profile.linkedin_url || '',
    leetcode_url: (profile as any).leetcode_url || '',
    twitter_url: profile.twitter_url || '',
    portfolio_url: profile.portfolio_url || '',
  })
  const [saving, setSaving] = useState(false)
  const router = useRouter()

  const handleSave = async () => {
    setSaving(true)
    try {
      const res = await fetch('/api/users/me', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      })
      if (!res.ok) {
        const body = await res.json().catch(() => ({}))
        throw new Error(body?.error || `Server error ${res.status}`)
      }
      toast.success('Social links updated!')
      router.refresh()
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Unknown error'
      toast.error(`Failed to save: ${msg}`)
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="space-y-8">
      <SectionBlock title="Social Presence" accentLeft>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {/* GitHub */}
          <Field label="GitHub URL">
            <div className="relative">
              <Github className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500" />
              <input
                type="url"
                value={form.github_url}
                onChange={e => setForm({ ...form, github_url: e.target.value })}
                placeholder="https://github.com/username"
                className="w-full bg-white/[0.03] border border-white/10 rounded-xl pl-10 pr-4 py-2.5 text-white placeholder:text-gray-600 focus:outline-none focus:border-purple-500/50 focus:ring-1 focus:ring-purple-500/20 transition-all"
              />
            </div>
          </Field>

          {/* LinkedIn */}
          <Field label="LinkedIn URL">
            <div className="relative">
              <Linkedin className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500" />
              <input
                type="url"
                value={form.linkedin_url}
                onChange={e => setForm({ ...form, linkedin_url: e.target.value })}
                placeholder="https://linkedin.com/in/username"
                className="w-full bg-white/[0.03] border border-white/10 rounded-xl pl-10 pr-4 py-2.5 text-white placeholder:text-gray-600 focus:outline-none focus:border-purple-500/50 focus:ring-1 focus:ring-purple-500/20 transition-all"
              />
            </div>
          </Field>

          {/* LeetCode */}
          <Field label="LeetCode URL">
            <div className="relative">
              <svg role="img" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg" fill="currentColor" className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500">
                <path d="M13.483 0a1.374 1.374 0 0 0-.961.438L7.116 6.226l-3.854 4.126a5.266 5.266 0 0 0-1.209 2.104 5.35 5.35 0 0 0-.125.513 5.527 5.527 0 0 0 .062 2.362 5.83 5.83 0 0 0 .349 1.017 5.938 5.938 0 0 0 1.271 1.818l4.277 4.193.039.038c2.248 2.165 5.852 2.133 8.063-.074l2.396-2.392c.54-.54.54-1.414.003-1.955a1.378 1.378 0 0 0-1.951-.003l-2.396 2.392a3.021 3.021 0 0 1-4.205.038l-.02-.019-4.276-4.193c-.652-.64-.972-1.469-.948-2.263a2.68 2.68 0 0 1 .066-.523 2.545 2.545 0 0 1 .619-1.164L9.13 8.114c1.058-1.134 3.204-1.27 4.43-.278l3.501 2.831c.593.48 1.461.387 1.956-.207a1.384 1.384 0 0 0-.207-1.953l-3.5-2.831c-2.293-1.854-5.76-1.554-7.66.721l-1.026 1.099-2.093-2.24a1.373 1.373 0 0 0-1.951.018 1.383 1.383 0 0 0-.018 1.955l2.093 2.24L22.44 2.11C23.085 1.5 23.13 0.5 22.5.092c-.63-.408-1.55-.308-2.062.224l-3.235 3.364-1.28-1.109-2.09-1.814a1.365 1.365 0 0 0-.961-.438z"/>
              </svg>
              <input
                type="url"
                value={form.leetcode_url}
                onChange={e => setForm({ ...form, leetcode_url: e.target.value })}
                placeholder="https://leetcode.com/username"
                className="w-full bg-white/[0.03] border border-white/10 rounded-xl pl-10 pr-4 py-2.5 text-white placeholder:text-gray-600 focus:outline-none focus:border-purple-500/50 focus:ring-1 focus:ring-purple-500/20 transition-all"
              />
            </div>
          </Field>

          {/* X (Twitter) */}
          <Field label="X URL">
            <div className="relative">
              <svg role="img" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg" fill="currentColor" className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500">
                <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/>
              </svg>
              <input
                type="url"
                value={form.twitter_url}
                onChange={e => setForm({ ...form, twitter_url: e.target.value })}
                placeholder="https://x.com/username"
                className="w-full bg-white/[0.03] border border-white/10 rounded-xl pl-10 pr-4 py-2.5 text-white placeholder:text-gray-600 focus:outline-none focus:border-purple-500/50 focus:ring-1 focus:ring-purple-500/20 transition-all"
              />
            </div>
          </Field>

          {/* Portfolio */}
          <Field label="Portfolio URL">
            <div className="relative">
              <Globe className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500" />
              <input
                type="url"
                value={form.portfolio_url}
                onChange={e => setForm({ ...form, portfolio_url: e.target.value })}
                placeholder="https://yourportfolio.com"
                className="w-full bg-white/[0.03] border border-white/10 rounded-xl pl-10 pr-4 py-2.5 text-white placeholder:text-gray-600 focus:outline-none focus:border-purple-500/50 focus:ring-1 focus:ring-purple-500/20 transition-all"
              />
            </div>
          </Field>
        </div>
      </SectionBlock>

      <SaveBar onSave={handleSave} saving={saving} />
    </div>
  )
}

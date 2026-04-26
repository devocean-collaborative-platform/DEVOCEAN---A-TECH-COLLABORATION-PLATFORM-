'use client'

import React, { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Github, Linkedin, Globe, Twitter } from 'lucide-react'
import { toast } from 'sonner'
import { SectionBlock, Field, Input, SaveBar } from './SettingsIdentityForm'

interface Profile {
  github_url: string | null
  linkedin_url: string | null
  portfolio_url: string | null
  twitter_url: string | null
}

export default function SettingsSocialForm({ profile }: { profile: Profile }) {
  const [form, setForm] = useState({
    github_url: profile.github_url || '',
    linkedin_url: profile.linkedin_url || '',
    portfolio_url: profile.portfolio_url || '',
    twitter_url: profile.twitter_url || '',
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

          <Field label="LeetCode URL">
            <div className="relative">
              <Globe className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500" />
              <input
                type="url"
                value={form.linkedin_url}
                onChange={e => setForm({ ...form, linkedin_url: e.target.value })}
                placeholder="https://leetcode.com/username"
                className="w-full bg-white/[0.03] border border-white/10 rounded-xl pl-10 pr-4 py-2.5 text-white placeholder:text-gray-600 focus:outline-none focus:border-purple-500/50 focus:ring-1 focus:ring-purple-500/20 transition-all"
              />
            </div>
          </Field>

          <Field label="Portfolio URL">
            <div className="relative">
              <Globe className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500" />
              <input
                type="url"
                value={form.portfolio_url}
                onChange={e => setForm({ ...form, portfolio_url: e.target.value })}
                placeholder="Portfolio URL"
                className="w-full bg-white/[0.03] border border-white/10 rounded-xl pl-10 pr-4 py-2.5 text-white placeholder:text-gray-600 focus:outline-none focus:border-purple-500/50 focus:ring-1 focus:ring-purple-500/20 transition-all"
              />
            </div>
          </Field>

          <Field label="Twitter URL">
            <div className="relative">
              <Twitter className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500" />
              <input
                type="url"
                value={form.twitter_url}
                onChange={e => setForm({ ...form, twitter_url: e.target.value })}
                placeholder="https://twitter.com/username"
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


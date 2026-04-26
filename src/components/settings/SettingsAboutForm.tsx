'use client'

import React, { useState } from 'react'
import { toast } from 'sonner'
import { useQueryClient } from '@tanstack/react-query'
import { SectionBlock, SaveBar } from './SettingsIdentityForm'

interface Profile {
  about: string | null
}

export default function SettingsAboutForm({ profile }: { profile: Profile }) {
  const [about, setAbout] = useState(profile.about || '')
  const [saving, setSaving] = useState(false)
  const queryClient = useQueryClient()

  const handleSave = async () => {
    setSaving(true)
    try {
      const res = await fetch('/api/users/me', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ about }),
      })
      if (!res.ok) throw new Error()
      
      queryClient.invalidateQueries({ queryKey: ['myProfile'] })
      
      toast.success('About section updated!')
    } catch {
      toast.error('Failed to save.')
    } finally {
      setSaving(false)
    }
  }

  const insertFormat = (prefix: string, suffix: string) => {
    const el = document.getElementById('about-textarea') as HTMLTextAreaElement
    if (!el) return
    const start = el.selectionStart
    const end = el.selectionEnd
    const selected = about.slice(start, end)
    const newVal = about.slice(0, start) + prefix + selected + suffix + about.slice(end)
    setAbout(newVal)
    setTimeout(() => {
      el.focus()
      el.setSelectionRange(start + prefix.length, end + prefix.length)
    }, 0)
  }

  return (
    <div className="space-y-8">
      <SectionBlock title="About" accentLeft>
        {/* Minimal toolbar */}
        <div className="flex items-center gap-2 mb-3">
          <button
            type="button"
            onClick={() => insertFormat('**', '**')}
            className="w-8 h-8 flex items-center justify-center rounded-lg bg-white/5 border border-white/10 text-gray-400 hover:text-white hover:bg-white/10 transition-colors text-sm font-bold"
            title="Bold"
          >
            B
          </button>
          <button
            type="button"
            onClick={() => insertFormat('*', '*')}
            className="w-8 h-8 flex items-center justify-center rounded-lg bg-white/5 border border-white/10 text-gray-400 hover:text-white hover:bg-white/10 transition-colors italic"
            title="Italic"
          >
            I
          </button>
          <button
            type="button"
            onClick={() => insertFormat('`', '`')}
            className="w-8 h-8 flex items-center justify-center rounded-lg bg-white/5 border border-white/10 text-gray-400 hover:text-white hover:bg-white/10 transition-colors font-mono text-xs"
            title="Code"
          >
            {'</>'}
          </button>
        </div>

        <textarea
          id="about-textarea"
          rows={10}
          value={about}
          onChange={e => setAbout(e.target.value)}
          placeholder="Tell the community about yourself, your work, your vision..."
          className="w-full bg-[#1b1b20] border border-white/5 rounded-xl px-4 py-3 text-white placeholder:text-gray-600 shadow-[inset_2px_2px_5px_rgba(0,0,0,0.4)] focus:outline-none focus:border-white/20 transition-all resize-none leading-relaxed text-sm"
          maxLength={2000}
        />
        <div className="flex items-center justify-between mt-2">
          <p className="text-xs text-gray-600">Rich markdown supported for formatting.</p>
          <span className="text-xs text-gray-600">{about.length}/2000</span>
        </div>
      </SectionBlock>

      <SaveBar onSave={handleSave} saving={saving} />
    </div>
  )
}


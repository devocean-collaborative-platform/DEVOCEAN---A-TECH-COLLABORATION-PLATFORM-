'use client'

import React, { useState } from 'react'
import Image from 'next/image'
import { useRouter } from 'next/navigation'
import { DOMAINS } from '@/constants/domains'
import { toast } from 'sonner'
import { useQueryClient } from '@tanstack/react-query'
import { ShinyButton } from '@/components/ui/ShinyButton'
import { useUploadThing } from '@/utils/uploadthing'
import { Loader2, Camera, Trash2, Info } from 'lucide-react'

interface Profile {
  full_name: string
  primary_profession: string | null
  primary_domain: string | null
  current_status: string
  tagline: string | null
  location: string | null
  avatar_url: string | null
}

export default function SettingsIdentityForm({ profile }: { profile: Profile }) {
  const [form, setForm] = useState({
    full_name: profile.full_name,
    primary_profession: profile.primary_profession || '',
    primary_domain: profile.primary_domain || '',
    current_status: profile.current_status || 'open',
    tagline: profile.tagline || '',
    location: profile.location || '',
    avatar_url: profile.avatar_url || '',
  })
  const [saving, setSaving] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [imgError, setImgError] = useState(false)
  const router = useRouter()
  const queryClient = useQueryClient()

  // Custom upload helper
  const { startUpload } = useUploadThing('avatarUploader', {
    onUploadBegin: () => setUploading(true),
    onClientUploadComplete: (res: any) => {
      setUploading(false)
      if (res?.[0]) {
        setForm(prev => ({ ...prev, avatar_url: res[0].url }))
        setImgError(false)
        toast.success('Avatar uploaded! Save changes to apply.')
      }
    },
    onUploadError: (error: Error) => {
      setUploading(false)
      toast.error(`Upload failed: ${error.message}`)
    },
  })

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (file) {
      await startUpload([file])
    }
  }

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
      toast.success('Profile updated successfully!')
      
      queryClient.invalidateQueries({ queryKey: ['myProfile'] })

      router.refresh()
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Unknown error'
      if (msg.includes('users_tagline_check')) {
        toast.error('The character limit for your tagline is strictly set to 250 characters.')
      } else {
        toast.error(`Failed to save: ${msg}`)
      }
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="bg-[#1b1b20] border border-white/5 rounded-2xl shadow-[8px_8px_16px_rgba(0,0,0,0.4)] p-4 md:p-6 overflow-hidden">
        <h2 className="text-base md:text-lg font-bold font-lexend text-white border-b border-white/5 pb-3 mb-4 tracking-tight">Identity Profile</h2>
        
        {/* Profile Avatar Selection - Compact & Perfect Fit */}
        <div className="flex flex-col md:flex-row items-center md:items-start gap-8 pb-8 border-b border-white/5 mb-6">
          {/* Smaller Avatar Container */}
          <div className="relative shrink-0 group">
            <div className="relative w-28 h-28 md:w-34 md:h-34 rounded-full p-[2px] bg-gradient-to-tr from-brand-purple to-brand-cyan transition-all duration-500 group-hover:shadow-[0_0_20px_rgba(168,85,247,0.2)]">
              <div className="w-full h-full rounded-full overflow-hidden bg-[#121215] flex items-center justify-center relative shadow-inner">
                {(form.avatar_url && !imgError) ? (
                  <Image 
                    src={form.avatar_url} 
                    alt={form.full_name}
                    fill
                    className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-110"
                    onError={() => setImgError(true)}
                  />
                ) : (
                  <div className="flex items-center justify-center w-full h-full bg-surface-darker text-white/20 font-bold text-2xl uppercase">
                    {form.full_name?.[0] || '?'}
                  </div>
                )}
                
                {!uploading && (
                  <label htmlFor="avatar-upload" className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 flex flex-col items-center justify-center cursor-pointer transition-opacity duration-300">
                    <Camera className="w-6 h-6 text-white mb-0.5" />
                    <span className="text-[9px] font-bold text-white uppercase tracking-wider">Change</span>
                  </label>
                )}
                
                {uploading && (
                  <div className="absolute inset-0 bg-black/70 flex flex-col items-center justify-center backdrop-blur-md z-10">
                    <Loader2 className="w-7 h-7 text-brand-purple animate-spin" />
                    <span className="mt-1 text-[8px] font-bold text-brand-purple uppercase animate-pulse">Uploading</span>
                  </div>
                )}
              </div>
            </div>
          </div>
          
          <div className="flex-1 min-w-0 space-y-5">
            <div className="text-center md:text-left space-y-1">
              <h3 className="text-xl font-bold text-white tracking-tight">
                Profile Photo
              </h3>
              <p className="text-[13px] text-white/30 max-w-sm mx-auto md:mx-0 font-mona leading-relaxed">
                A high-quality image helps build trust with your team and potential clients.
              </p>
            </div>
            
            <div className="flex flex-wrap items-center justify-center md:justify-start gap-3">
              <input 
                id="avatar-upload"
                type="file"
                accept="image/*"
                className="hidden"
                onChange={handleFileChange}
                disabled={uploading}
              />
              <button
                type="button"
                onClick={() => document.getElementById('avatar-upload')?.click()}
                disabled={uploading}
                className="flex items-center gap-2 h-10 px-6 rounded-lg bg-brand-purple hover:bg-brand-purple/90 text-white text-sm font-bold transition-all shadow-md active:scale-95 disabled:opacity-50 min-w-[140px] justify-center"
              >
                {uploading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Camera className="w-4 h-4" />}
                <span>{uploading ? 'Processing' : 'Upload Image'}</span>
              </button>
              
              {form.avatar_url && (
                <button
                  type="button"
                  onClick={() => setForm(prev => ({ ...prev, avatar_url: '' }))}
                  className="flex items-center gap-2 h-10 px-6 rounded-lg bg-white/5 border border-white/10 hover:border-red-500/30 hover:bg-red-500/5 text-white/40 hover:text-red-400 text-sm font-medium transition-all active:scale-95 min-w-[110px] justify-center"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Remove</span>
                </button>
              )}
            </div>
            
            <div className="relative overflow-hidden p-4 rounded-xl bg-[#1e1e24] border border-white/5">
              <div className="flex gap-3">
                <div className="shrink-0 w-8 h-8 rounded-lg bg-brand-purple/10 flex items-center justify-center text-brand-purple">
                  <Info className="w-4 h-4" />
                </div>
                <div className="space-y-0.5">
                  <h4 className="text-[12px] font-bold text-white/80 tracking-wide uppercase">Identity Specs</h4>
                  <p className="text-[11px] text-white/30 leading-relaxed max-w-sm font-mona">
                    JPG, PNG or GIF. Max <span className="text-white/50">4MB</span>. Aim for a <span className="text-white/50">1:1</span> ratio for best fitting.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-6">
          <Field label="Full Name" required>
            <Input
              value={form.full_name}
              onChange={v => setForm({ ...form, full_name: v })}
              placeholder="Your full name"
            />
          </Field>
          <Field label="Domain Title">
            <Input
              value={form.primary_profession}
              onChange={v => setForm({ ...form, primary_profession: v })}
              placeholder="e.g. Generative AI Engineer"
            />
          </Field>
          <Field label="Availability Status">
            <select
              value={form.current_status}
              onChange={e => setForm({ ...form, current_status: e.target.value })}
              className="w-full bg-[#1b1b20] border border-white/5 rounded-lg px-4 py-2.5 text-white shadow-[inset_2px_2px_5px_rgba(0,0,0,0.4)] focus:outline-none focus:border-white/20 transition-all appearance-none"
            >
              <option value="open">Open to Collaborate</option>
              <option value="in_team">In a Team</option>
              <option value="busy">Busy</option>
            </select>
          </Field>
          <Field label="Vision/Headline">
            <Input
              value={form.tagline}
              onChange={v => setForm({ ...form, tagline: v })}
              placeholder="Architecting the next generation of..."
              maxLength={250}
            />
          </Field>
          <Field label="Primary Domain" className="md:col-span-2">
            <select
              value={form.primary_domain}
              onChange={e => setForm({ ...form, primary_domain: e.target.value })}
              className="w-full bg-[#1b1b20] border border-white/5 rounded-lg px-4 py-2.5 text-white shadow-[inset_2px_2px_5px_rgba(0,0,0,0.4)] focus:outline-none focus:border-white/20 transition-all appearance-none"
            >
              <option value="">Select a domain</option>
              {DOMAINS.map(d => (
                <option key={d.id} value={d.id}>{d.icon} {d.name}</option>
              ))}
            </select>
          </Field>
          <Field label="Location" className="md:col-span-2">
            <Input
              value={form.location}
              onChange={v => setForm({ ...form, location: v })}
              placeholder="e.g. Delhi, Bangalore, San Francisco"
            />
          </Field>
        </div>
      </div>

      <SaveBar onSave={handleSave} saving={saving} />
    </div>
  )
}

// ── Shared sub-components ──────────────────────────────

export function SectionBlock({
  title, children, accentLeft = false
}: { title: string; children: React.ReactNode; accentLeft?: boolean }) {
  return (
    <div>
      <h2 className={`text-base md:text-xl font-bold text-white mb-4 pl-4 ${accentLeft ? 'border-l-4 border-purple-500' : ''}`}>
        {title}
      </h2>
      <div className="bg-[#1b1b20] border border-white/5 rounded-2xl shadow-[12px_12px_24px_rgba(0,0,0,0.6),-8px_-8px_16px_rgba(255,255,255,0.01)] p-4 md:p-6">
        {children}
      </div>
    </div>
  )
}

export function Field({
  label, children, required, className
}: { label: string; children: React.ReactNode; required?: boolean; className?: string }) {
  return (
    <div className={`space-y-2 ${className || ''}`}>
      <label className="text-[13px] md:text-sm font-medium text-gray-300">
        {label} {required && <span className="text-red-500">*</span>}
      </label>
      {children}
    </div>
  )
}

export function Input({
  value, onChange, placeholder, type = 'text', maxLength
}: { value: string; onChange: (v: string) => void; placeholder?: string; type?: string; maxLength?: number }) {
  return (
    <input
      type={type}
      value={value}
      onChange={e => onChange(e.target.value)}
      placeholder={placeholder}
      maxLength={maxLength}
      className="w-full min-h-[44px] bg-[#1b1b20] border border-white/5 rounded-xl px-4 py-2.5 text-white placeholder:text-gray-600 shadow-[inset_2px_2px_5px_rgba(0,0,0,0.4)] focus:outline-none focus:border-white/20 transition-all"
    />
  )
}

export function SaveBar({ onSave, saving }: { onSave: () => void; saving: boolean }) {
  return (
    <div className="sticky bottom-0 bg-[#1b1b20]/95 backdrop-blur-md border-t border-white/5 -mx-4 px-4 sm:mx-0 sm:px-0 py-4 mt-8 flex flex-col sm:flex-row items-center justify-between gap-4 z-50">
      <p className="text-xs text-[#A0A0A0]">Securely saving your profile data.</p>
      <div className="flex items-center gap-3 w-full sm:w-auto">
        <button
          onClick={() => window.location.reload()}
          className="flex-1 sm:flex-none px-5 py-2.5 rounded-xl text-sm font-medium text-gray-400 hover:text-white bg-[#1b1b20] border border-white/5 shadow-[4px_4px_8px_rgba(0,0,0,0.5),-4px_-4px_8px_rgba(255,255,255,0.01)] hover:bg-white/[0.02] transition-all active:scale-[0.98]"
        >
          Discard
        </button>
        <ShinyButton onClick={onSave} disabled={saving} variant="primary" className="flex-1 sm:flex-none !rounded-xl !text-sm !px-8 !py-2.5 disabled:opacity-50 w-full md:w-auto h-11">
          {saving ? 'Updating...' : 'Update Profile'}
        </ShinyButton>
      </div>
    </div>
  )
}



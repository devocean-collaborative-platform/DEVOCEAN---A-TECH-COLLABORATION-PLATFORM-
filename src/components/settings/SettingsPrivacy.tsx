'use client'

import { Shield, Eye, Mail as MailIcon, Loader2, CheckCircle2 } from 'lucide-react'
import { Switch } from '@/components/ui/Switch'
import { useState, useCallback, useEffect } from 'react'
import { toast } from 'sonner'

interface SettingsPrivacyProps {
  userId: string
  initialSettings: {
    is_profile_public?: boolean | null
    show_email_publicly?: boolean | null
  }
  onUpdate?: (updates: any) => void
}

type PrivacyField = 'is_profile_public' | 'show_email_publicly'

export default function SettingsPrivacy({ userId, initialSettings, onUpdate }: SettingsPrivacyProps) {
  const [isProfilePublic, setIsProfilePublic] = useState(
    initialSettings?.is_profile_public ?? true
  )
  const [showEmail, setShowEmail] = useState(
    initialSettings?.show_email_publicly ?? true
  )

  // Keep state in sync with props
  useEffect(() => {
    setIsProfilePublic(initialSettings?.is_profile_public ?? true)
    setShowEmail(initialSettings?.show_email_publicly ?? true)
  }, [initialSettings])
  const [saving, setSaving] = useState<PrivacyField | null>(null)
  const [saved, setSaved] = useState<PrivacyField | null>(null)

  const persistSetting = useCallback(async (field: PrivacyField, value: boolean) => {
    setSaving(field)
    setSaved(null)
    try {
      const res = await fetch('/api/users/me', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ [field]: value }),
      })

      if (!res.ok) {
        const err = await res.json().catch(() => ({}))
        throw new Error(err.error || 'Failed to save')
      }

      onUpdate?.({ [field]: value })
      setSaved(field)
      setTimeout(() => setSaved(null), 2000)
    } catch (e: any) {
      toast.error('Failed to save: ' + (e.message || 'Unknown error'))
      // Revert toggle on failure
      if (field === 'is_profile_public') setIsProfilePublic(prev => !prev)
      if (field === 'show_email_publicly') setShowEmail(prev => !prev)
    } finally {
      setSaving(null)
    }
  }, [])

  const handleProfilePublicToggle = (checked: boolean) => {
    setIsProfilePublic(checked)
    persistSetting('is_profile_public', checked)
  }

  const handleShowEmailToggle = (checked: boolean) => {
    setShowEmail(checked)
    persistSetting('show_email_publicly', checked)
  }

  return (
    <div className="space-y-6 md:space-y-8 animate-in fade-in duration-300 pb-20 md:pb-0">
      <div className="flex items-center gap-3 border-b border-white/10 pb-4">
        <div className="w-10 h-10 rounded-xl bg-orange-500/10 flex items-center justify-center">
          <Shield className="w-5 h-5 text-orange-400" />
        </div>
        <div>
          <h2 className="text-xl font-bold text-foreground">Privacy Settings</h2>
          <p className="text-muted-foreground text-sm">Changes save automatically</p>
        </div>
      </div>

      <div className="space-y-4">
        {/* Public Profile */}
        <div className="p-4 md:p-6 rounded-2xl bg-[var(--card-bg)] border border-[var(--card-border)] flex items-center justify-between gap-4">
          <div className="flex gap-3 items-start flex-1">
            <Eye className="w-5 h-5 text-muted-foreground mt-0.5 shrink-0" />
            <div>
              <p className="text-sm font-medium text-foreground">Public Profile</p>
              <p className="text-xs text-muted-foreground mt-1">
                When enabled, your profile can be discovered and viewed by other users. When disabled, you are hidden from search results.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {saving === 'is_profile_public' && (
              <Loader2 className="w-4 h-4 animate-spin text-muted-foreground" />
            )}
            {saved === 'is_profile_public' && (
              <CheckCircle2 className="w-4 h-4 text-green-500" />
            )}
            <Switch
              checked={isProfilePublic}
              onCheckedChange={handleProfilePublicToggle}
              disabled={saving === 'is_profile_public'}
            />
          </div>
        </div>

        {/* Show Email */}
        <div className="p-4 md:p-6 rounded-2xl bg-[var(--card-bg)] border border-[var(--card-border)] flex items-center justify-between gap-4">
          <div className="flex gap-3 items-start flex-1">
            <MailIcon className="w-5 h-5 text-muted-foreground mt-0.5 shrink-0" />
            <div>
              <p className="text-sm font-medium text-foreground">Show Email on Profile</p>
              <p className="text-xs text-muted-foreground mt-1">
                Display your contact email publicly on your profile page.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {saving === 'show_email_publicly' && (
              <Loader2 className="w-4 h-4 animate-spin text-muted-foreground" />
            )}
            {saved === 'show_email_publicly' && (
              <CheckCircle2 className="w-4 h-4 text-green-500" />
            )}
            <Switch
              checked={showEmail}
              onCheckedChange={handleShowEmailToggle}
              disabled={saving === 'show_email_publicly'}
            />
          </div>
        </div>
      </div>

      {/* Info note */}
      <div className="p-4 rounded-xl bg-orange-500/5 border border-orange-500/15 flex gap-3 items-start">
        <Shield className="w-4 h-4 text-orange-400 mt-0.5 shrink-0" />
        <p className="text-xs text-muted-foreground leading-relaxed">
          <span className="font-semibold text-foreground">Privacy is enforced server-side.</span> When your profile is set to private, you are removed from all search results and your profile page returns a "Private Profile" screen to other users.
        </p>
      </div>
    </div>
  )
}

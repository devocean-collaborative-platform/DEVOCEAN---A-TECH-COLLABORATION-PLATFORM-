'use client'

import { Shield, Eye, Mail as MailIcon } from 'lucide-react'
import { Switch } from '@/components/ui/Switch'
import { useState } from 'react'
import { toast } from 'sonner'
import { createClient } from '@/lib/supabase/client'
import { Loader2 } from 'lucide-react'

export default function SettingsPrivacy({ userId, initialSettings }: { userId: string, initialSettings: any }) {
  const [isProfilePublic, setIsProfilePublic] = useState(initialSettings?.is_profile_public ?? true)
  const [showEmail, setShowEmail] = useState(initialSettings?.show_email_publicly ?? false)
  const [isSaving, setIsSaving] = useState(false)
  const supabase = createClient()

  const handleSave = async () => {
    setIsSaving(true)
    try {
      const { error } = await (supabase as any)
        .from('users')
        .update({
          is_profile_public: isProfilePublic,
          show_email_publicly: showEmail,
        } as any)
        .eq('id', userId)

      if (error) throw error
      toast.success('Privacy settings saved successfully.')
    } catch (e: any) {
      toast.error('Failed to save settings: ' + e.message)
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <div className="space-y-6 md:space-y-8 animate-in fade-in duration-300 pb-20 md:pb-0">
      <div className="flex items-center gap-3 border-b border-white/10 pb-4">
        <div className="w-10 h-10 rounded-xl bg-orange-500/10 flex items-center justify-center">
          <Shield className="w-5 h-5 text-orange-400" />
        </div>
        <div>
          <h2 className="text-xl font-bold text-foreground">Privacy Settings</h2>
          <p className="text-muted-foreground text-sm">Control who can see your information</p>
        </div>
      </div>

      <div className="space-y-4">
        <div className="p-4 md:p-6 rounded-2xl bg-[var(--card-bg)] border border-[var(--card-border)] flex items-center justify-between gap-4">
          <div className="flex gap-3 items-start">
            <Eye className="w-5 h-5 text-muted-foreground mt-0.5 shrink-0" />
            <div>
              <p className="text-sm font-medium text-foreground">Public Profile</p>
              <p className="text-xs text-muted-foreground mt-1">When enabled, your profile can be discovered and viewed by other users on DEVOCEAN.</p>
            </div>
          </div>
          <Switch checked={isProfilePublic} onCheckedChange={(checked) => setIsProfilePublic(checked)} />
        </div>

        <div className="p-4 md:p-6 rounded-2xl bg-[var(--card-bg)] border border-[var(--card-border)] flex items-center justify-between gap-4">
          <div className="flex gap-3 items-start">
            <MailIcon className="w-5 h-5 text-muted-foreground mt-0.5 shrink-0" />
            <div>
              <p className="text-sm font-medium text-foreground">Show Email on Profile</p>
              <p className="text-xs text-muted-foreground mt-1">Display your contact email publicly on your profile page.</p>
            </div>
          </div>
          <Switch checked={showEmail} onCheckedChange={(checked) => setShowEmail(checked)} />
        </div>
      </div>

      <div className="flex justify-end pt-4">
        <button
          onClick={handleSave}
          disabled={isSaving}
          className="w-full md:w-auto px-6 py-2.5 rounded-xl bg-brand-purple text-white text-sm font-bold hover:bg-brand-purple/90 transition-all flex justify-center items-center gap-2"
        >
          {isSaving ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Save Privacy Settings'}
        </button>
      </div>
    </div>
  )
}


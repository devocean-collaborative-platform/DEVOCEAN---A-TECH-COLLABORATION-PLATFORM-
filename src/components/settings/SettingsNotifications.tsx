'use client'

import { Bell, Mail as MailIcon, Smartphone } from 'lucide-react'
import { Switch } from '@/components/ui/Switch'
import { useState } from 'react'
import { toast } from 'sonner'
import { createClient } from '@/lib/supabase/client'
import { Loader2 } from 'lucide-react'

export default function SettingsNotifications({ userId, initialSettings }: { userId: string, initialSettings: any }) {
  const [emailAlerts, setEmailAlerts] = useState(initialSettings?.email_notifications_enabled ?? true)
  const [marketingAlerts, setMarketingAlerts] = useState(initialSettings?.marketing_emails_enabled ?? false)
  const [isSaving, setIsSaving] = useState(false)
  const supabase = createClient()

  const handleSave = async () => {
    setIsSaving(true)
    try {
      const { error } = await (supabase as any)
        .from('users')
        .update({
          email_notifications_enabled: emailAlerts,
          marketing_emails_enabled: marketingAlerts,
        } as any)
        .eq('id', userId)

      if (error) throw error
      toast.success('Notification preferences saved.')
    } catch (e: any) {
      toast.error('Failed to save preferences: ' + e.message)
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <div className="space-y-6 md:space-y-8 animate-in fade-in duration-300 pb-20 md:pb-0">
      <div className="flex items-center gap-3 border-b border-white/10 pb-4">
        <div className="w-10 h-10 rounded-xl bg-pink-500/10 flex items-center justify-center">
          <Bell className="w-5 h-5 text-pink-400" />
        </div>
        <div>
          <h2 className="text-xl font-bold text-foreground">Notification Preferences</h2>
          <p className="text-muted-foreground text-sm">Choose what we notify you about</p>
        </div>
      </div>

      {/* Mobile Card List & Desktop Cards (Responsive default) */}
      <div className="space-y-4">
        <h3 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground mb-2">Email Notifications</h3>
        
        <div className="p-4 rounded-xl bg-[var(--card-bg)] border border-[var(--card-border)] flex items-center justify-between gap-4">
          <div className="flex gap-3 items-start">
            <MailIcon className="w-5 h-5 text-muted-foreground mt-0.5 shrink-0" />
            <div>
              <p className="text-sm font-medium text-foreground leading-none">Activity Alerts</p>
              <p className="text-xs text-muted-foreground mt-1.5 leading-relaxed">Get emails for collaboration requests, messages, and project comments.</p>
            </div>
          </div>
          <Switch checked={emailAlerts} onCheckedChange={(checked) => setEmailAlerts(checked)} />
        </div>

        <div className="p-4 rounded-xl bg-[var(--card-bg)] border border-[var(--card-border)] flex items-center justify-between gap-4">
          <div className="flex gap-3 items-start">
            <Smartphone className="w-5 h-5 text-muted-foreground mt-0.5 shrink-0" />
            <div>
              <p className="text-sm font-medium text-foreground leading-none">Marketing & Updates</p>
              <p className="text-xs text-muted-foreground mt-1.5 leading-relaxed">Receive news about new features, tips, and platform updates.</p>
            </div>
          </div>
          <Switch checked={marketingAlerts} onCheckedChange={(checked) => setMarketingAlerts(checked)} />
        </div>
      </div>

      <div className="flex justify-end pt-4">
        <button
          onClick={handleSave}
          disabled={isSaving}
          className="w-full md:w-auto px-6 py-2.5 rounded-xl bg-brand-purple text-white text-sm font-bold hover:bg-brand-purple/90 transition-all flex items-center justify-center gap-2"
        >
          {isSaving ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Save Preferences'}
        </button>
      </div>
    </div>
  )
}


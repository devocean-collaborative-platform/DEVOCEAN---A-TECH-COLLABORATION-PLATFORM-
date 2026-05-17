'use client'

import { Bell, Mail as MailIcon, Smartphone, Loader2, CheckCircle2 } from 'lucide-react'
import { Switch } from '@/components/ui/Switch'
import { useState, useCallback, useEffect } from 'react'
import { toast } from 'sonner'

interface SettingsNotificationsProps {
  userId: string
  initialSettings: {
    email_notifications_enabled?: boolean | null
    marketing_emails_enabled?: boolean | null
  }
  onUpdate?: (updates: any) => void
}

type NotificationField = 'email_notifications_enabled' | 'marketing_emails_enabled'

export default function SettingsNotifications({ userId, initialSettings, onUpdate }: SettingsNotificationsProps) {
  const [emailAlerts, setEmailAlerts] = useState(
    initialSettings?.email_notifications_enabled ?? true
  )
  const [marketingAlerts, setMarketingAlerts] = useState(
    initialSettings?.marketing_emails_enabled ?? true
  )

  // Keep state in sync with props
  useEffect(() => {
    setEmailAlerts(initialSettings?.email_notifications_enabled ?? true)
    setMarketingAlerts(initialSettings?.marketing_emails_enabled ?? true)
  }, [initialSettings])
  const [saving, setSaving] = useState<NotificationField | null>(null)
  const [saved, setSaved] = useState<NotificationField | null>(null)

  const persistSetting = useCallback(async (field: NotificationField, value: boolean) => {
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
      if (field === 'email_notifications_enabled') setEmailAlerts(prev => !prev)
      if (field === 'marketing_emails_enabled') setMarketingAlerts(prev => !prev)
    } finally {
      setSaving(null)
    }
  }, [])

  const handleEmailToggle = (checked: boolean) => {
    setEmailAlerts(checked)
    persistSetting('email_notifications_enabled', checked)
  }

  const handleMarketingToggle = (checked: boolean) => {
    setMarketingAlerts(checked)
    persistSetting('marketing_emails_enabled', checked)
  }

  return (
    <div className="space-y-6 md:space-y-8 animate-in fade-in duration-300 pb-20 md:pb-0">
      <div className="flex items-center gap-3 border-b border-white/10 pb-4">
        <div className="w-10 h-10 rounded-xl bg-pink-500/10 flex items-center justify-center">
          <Bell className="w-5 h-5 text-pink-400" />
        </div>
        <div>
          <h2 className="text-xl font-bold text-foreground">Notification Preferences</h2>
          <p className="text-muted-foreground text-sm">Changes save automatically</p>
        </div>
      </div>

      <div className="space-y-4">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-2">Channel Settings</h3>
        
        {/* Activity Alerts */}
        <div className="p-4 rounded-xl bg-[var(--card-bg)] border border-[var(--card-border)] flex items-center justify-between gap-4">
          <div className="flex gap-3 items-start flex-1">
            <MailIcon className="w-5 h-5 text-muted-foreground mt-0.5 shrink-0" />
            <div>
              <p className="text-sm font-medium text-foreground leading-none">Activity Alerts</p>
              <p className="text-xs text-muted-foreground mt-1.5 leading-relaxed">
                Get emails for collaboration requests, messages, and project comments.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {saving === 'email_notifications_enabled' && (
              <Loader2 className="w-4 h-4 animate-spin text-muted-foreground" />
            )}
            {saved === 'email_notifications_enabled' && (
              <CheckCircle2 className="w-4 h-4 text-green-500" />
            )}
            <Switch 
              checked={emailAlerts} 
              onCheckedChange={handleEmailToggle} 
              disabled={saving === 'email_notifications_enabled'}
            />
          </div>
        </div>

        {/* Marketing Alerts */}
        <div className="p-4 rounded-xl bg-[var(--card-bg)] border border-[var(--card-border)] flex items-center justify-between gap-4">
          <div className="flex gap-3 items-start flex-1">
            <Smartphone className="w-5 h-5 text-muted-foreground mt-0.5 shrink-0" />
            <div>
              <p className="text-sm font-medium text-foreground leading-none">Marketing & Updates</p>
              <p className="text-xs text-muted-foreground mt-1.5 leading-relaxed">
                Receive news about new features, tips, and platform updates.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {saving === 'marketing_emails_enabled' && (
              <Loader2 className="w-4 h-4 animate-spin text-muted-foreground" />
            )}
            {saved === 'marketing_emails_enabled' && (
              <CheckCircle2 className="w-4 h-4 text-green-500" />
            )}
            <Switch 
              checked={marketingAlerts} 
              onCheckedChange={handleMarketingToggle} 
              disabled={saving === 'marketing_emails_enabled'}
            />
          </div>
        </div>
      </div>

      {/* Persistence Note */}
      <div className="p-4 rounded-xl bg-pink-500/5 border border-pink-500/15 flex gap-3 items-start">
        <Bell className="w-4 h-4 text-pink-400 mt-0.5 shrink-0" />
        <p className="text-xs text-muted-foreground leading-relaxed">
          <span className="font-semibold text-foreground">Preferences are synced globally.</span> These settings affect all devices connected to your account. We prioritize your privacy and only send essential notifications when activity alerts are disabled.
        </p>
      </div>
    </div>
  )
}

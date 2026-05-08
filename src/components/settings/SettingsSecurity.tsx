'use client'

import { Cpu, ShieldCheck, AlertTriangle } from 'lucide-react'
import { Switch } from '@/components/ui/Switch'
import { useState } from 'react'
import { toast } from 'sonner'
import { createClient } from '@/lib/supabase/client'
import { Loader2 } from 'lucide-react'
import { useClerk } from '@clerk/nextjs'

export default function SettingsSecurity({ userId, initialSettings }: { userId: string, initialSettings: any }) {
  const [securityAlerts, setSecurityAlerts] = useState(initialSettings?.security_alerts_enabled ?? true)
  const [isSaving, setIsSaving] = useState(false)
  const supabase = createClient()
  const { signOut } = useClerk()

  const handleSave = async () => {
    setIsSaving(true)
    try {
      const { error } = await (supabase as any)
        .from('users')
        .update({
          security_alerts_enabled: securityAlerts,
        } as any)
        .eq('id', userId)

      if (error) throw error
      toast.success('Security settings saved successfully.')
    } catch (e: any) {
      toast.error('Failed to save settings: ' + e.message)
    } finally {
      setIsSaving(false)
    }
  }

  const handleSignOutAll = async () => {
    toast.loading('Signing out of all devices...')
    await signOut()
  }

  return (
    <div className="space-y-6 md:space-y-8 animate-in fade-in duration-300 pb-20 md:pb-0">
      <div className="flex items-center gap-3 border-b border-white/10 pb-4">
        <div className="w-10 h-10 rounded-xl bg-green-500/10 flex items-center justify-center">
          <Cpu className="w-5 h-5 text-green-400" />
        </div>
        <div>
          <h2 className="text-xl font-bold text-foreground">Account Security</h2>
          <p className="text-muted-foreground text-sm">Manage authentication and sessions</p>
        </div>
      </div>

      <div className="p-4 md:p-6 rounded-xl bg-[var(--sidebar-bg)] border border-[var(--card-border)]">
        <div className="flex items-start gap-4">
          <ShieldCheck className="w-6 h-6 text-green-400 shrink-0 mt-1" />
          <div>
            <h3 className="font-bold text-foreground">Authentication via Clerk</h3>
            <p className="text-sm text-muted-foreground mt-1">Your password, two-factor authentication, and connected social accounts are managed securely by Clerk. To change your password or manage 2FA, please use the Clerk profile dashboard.</p>
          </div>
        </div>
      </div>

      <div className="space-y-4">
        <div className="p-4 md:p-6 rounded-2xl bg-[var(--card-bg)] border border-[var(--card-border)] flex items-center justify-between gap-4">
          <div className="flex gap-3 items-start">
            <AlertTriangle className="w-5 h-5 text-muted-foreground mt-0.5 shrink-0" />
            <div>
              <p className="text-sm font-medium text-foreground">Security Alerts</p>
              <p className="text-xs text-muted-foreground mt-1">Receive emails when we detect suspicious login activity on your account.</p>
            </div>
          </div>
          <Switch checked={securityAlerts} onCheckedChange={(checked) => setSecurityAlerts(checked)} />
        </div>
      </div>

      <div className="flex flex-col md:flex-row justify-between items-center gap-4 pt-4">
        <button
          onClick={handleSignOutAll}
          className="w-full md:w-auto px-6 py-2.5 rounded-xl bg-white/5 text-foreground text-sm font-medium border border-white/10 hover:bg-white/10 transition-all"
        >
          Sign Out All Devices
        </button>

        <button
          onClick={handleSave}
          disabled={isSaving}
          className="w-full md:w-auto px-6 py-2.5 rounded-xl bg-brand-purple text-white text-sm font-bold hover:bg-brand-purple/90 transition-all flex items-center justify-center gap-2"
        >
          {isSaving ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Save Security Settings'}
        </button>
      </div>
    </div>
  )
}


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

  const [isDeleting, setIsDeleting] = useState(false)
  const [showDeleteModal, setShowDeleteModal] = useState(false)
  const [deleteConfirmText, setDeleteConfirmText] = useState('')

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

  const handleDeleteAccount = async () => {
    if (deleteConfirmText !== 'DELETE') return
    
    setIsDeleting(true)
    try {
      // Import dynamically to avoid top-level 'use server' issues if any
      const { deleteAccountAction } = await import('@/app/actions/delete-account')
      const result = await deleteAccountAction()
      
      if (result.success) {
        toast.success('Account deleted successfully.')
        await signOut() // Force client logout
        window.location.href = '/'
      } else {
        throw new Error(result.error)
      }
    } catch (e: any) {
      toast.error('Failed to delete account: ' + e.message)
      setIsDeleting(false)
    }
  }

  return (
    <div className="space-y-6 md:space-y-8 animate-in fade-in duration-300 pb-20 md:pb-0 relative">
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

      <div className="flex flex-col md:flex-row justify-between items-center gap-4 pt-4 border-b border-white/10 pb-8">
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

      {/* Danger Zone */}
      <div className="pt-4">
        <h3 className="text-lg font-bold text-red-500 mb-4">Danger Zone</h3>
        <div className="p-4 md:p-6 rounded-xl border border-red-500/20 bg-red-500/5 flex flex-col md:flex-row items-center justify-between gap-4">
          <div>
            <h4 className="font-bold text-foreground">Delete Account</h4>
            <p className="text-sm text-muted-foreground mt-1">
              Permanently delete your personal profile, projects, and opinions. 
              This action is <span className="font-bold text-red-400">NOT REVERSIBLE</span>.
              (Your team workspace activity will remain as "Former Member" to preserve team history.)
            </p>
          </div>
          <button
            onClick={() => setShowDeleteModal(true)}
            className="shrink-0 w-full md:w-auto px-6 py-2.5 rounded-xl bg-red-500/10 text-red-500 text-sm font-bold border border-red-500/20 hover:bg-red-500 hover:text-white transition-all"
          >
            Delete Account
          </button>
        </div>
      </div>

      {/* Delete Confirmation Modal */}
      {showDeleteModal && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in">
          <div className="w-full max-w-md bg-[var(--card-bg)] border border-red-500/30 rounded-2xl shadow-2xl p-6 relative overflow-hidden">
            <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-red-500 to-rose-500" />
            
            <div className="flex items-center gap-3 mb-4 text-red-500">
              <AlertTriangle className="w-6 h-6" />
              <h3 className="text-xl font-bold">Delete Account?</h3>
            </div>
            
            <p className="text-sm text-muted-foreground mb-4 leading-relaxed">
              This will strictly delete your personal data, profile, options, and projects. 
              Your account on Clerk will be permanently removed.
              <br /><br />
              <strong>Note:</strong> Your contributions, chats, and work in Team Workspaces will be preserved as <span className="text-foreground">"Former Member"</span> so your team doesn't lose data.
            </p>

            <div className="mb-6">
              <label className="text-sm text-foreground font-medium mb-2 block">
                Type <span className="font-bold text-red-500 select-none">DELETE</span> to confirm
              </label>
              <input
                type="text"
                value={deleteConfirmText}
                onChange={(e) => setDeleteConfirmText(e.target.value)}
                placeholder="DELETE"
                className="w-full bg-[var(--input-bg)] border border-[var(--input-border)] rounded-xl px-4 py-2.5 text-foreground focus:outline-none focus:border-red-500 transition-colors"
                disabled={isDeleting}
              />
            </div>

            <div className="flex gap-3 justify-end">
              <button
                onClick={() => {
                  setShowDeleteModal(false)
                  setDeleteConfirmText('')
                }}
                disabled={isDeleting}
                className="px-5 py-2 rounded-xl text-sm font-medium hover:bg-white/5 transition-colors disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                onClick={handleDeleteAccount}
                disabled={deleteConfirmText !== 'DELETE' || isDeleting}
                className="px-5 py-2 rounded-xl bg-red-500 text-white text-sm font-bold hover:bg-red-600 transition-colors disabled:opacity-50 flex items-center gap-2"
              >
                {isDeleting ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Yes, Delete My Account'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}


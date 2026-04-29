'use client'

import React, { useState, useEffect } from 'react'
import { CheckCircle2, XCircle, Clock, Building2, Globe, ShieldCheck, Loader2, Search } from 'lucide-react'
import { format } from 'date-fns'
import { toast } from 'sonner'

interface PendingVerification {
  id: string
  full_name: string
  email: string
  avatar_url: string
  created_at: string
  profile: {
    company_name: string
    company_website: string
    industry: string
    verification_status: string
  }
}

export default function AdminVerificationsPage() {
  const [verifications, setVerifications] = useState<PendingVerification[]>([])
  const [loading, setLoading] = useState(true)
  const [isProcessing, setIsProcessing] = useState<string | null>(null)
  const [search, setSearch] = useState('')

  const fetchVerifications = async () => {
    setLoading(true)
    try {
      const res = await fetch('/api/admin/verifications')
      const data = await res.json()
      if (data.verifications) {
        setVerifications(data.verifications)
      }
    } catch (e) {
      console.error(e)
      toast.error('Failed to load verifications')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchVerifications()
  }, [])

  const handleAction = async (userId: string, action: 'verify' | 'reject') => {
    setIsProcessing(userId)
    try {
      const res = await fetch('/api/admin/verifications', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ user_id: userId, action })
      })

      if (res.ok) {
        toast.success(`Client ${action === 'verify' ? 'verified' : 'rejected'} successfully`)
        setVerifications(prev => prev.filter(v => v.id !== userId))
      } else {
        const err = await res.json()
        toast.error(err.error || 'Failed to process verification')
      }
    } catch (e) {
      console.error(e)
      toast.error('Network error')
    } finally {
      setIsProcessing(null)
    }
  }

  const filtered = verifications.filter(v => 
    v.full_name?.toLowerCase().includes(search.toLowerCase()) ||
    v.profile?.company_name?.toLowerCase().includes(search.toLowerCase()) ||
    v.email?.toLowerCase().includes(search.toLowerCase())
  )

  return (
    <div className="flex flex-col gap-8 pb-20">
      <div className="flex flex-col gap-2">
        <h1 className="font-lexend font-bold text-[32px] text-white flex items-center gap-3">
          <ShieldCheck className="w-8 h-8 text-brand-purple" />
          Client Verifications
        </h1>
        <p className="font-mona text-[#A0A0A0] text-[14px]">Review and approve business credentials for client accounts.</p>
      </div>

      {/* Toolbar */}
      <div className="flex items-center gap-4 bg-[#111] border border-white/[0.05] p-4 rounded-xl">
        <div className="relative flex-1 max-w-[400px]">
          <Search className="w-4 h-4 text-[#888] absolute left-3 top-1/2 -translate-y-1/2" />
          <input 
            type="text"
            placeholder="Search by name, company, or email..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full bg-[#0A0A0A] border border-white/10 rounded-lg pl-9 pr-4 py-2 font-mona text-[13px] text-white focus:border-brand-purple outline-none"
          />
        </div>
        <div className="ml-auto flex items-center gap-2">
          <span className="px-3 py-1 rounded-full bg-brand-purple/10 border border-brand-purple/30 text-brand-purple text-[12px] font-mono font-bold">
            {filtered.length} Pending
          </span>
        </div>
      </div>

      {/* Queue */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        {loading ? (
          <div className="col-span-full py-20 flex flex-col items-center justify-center gap-4 text-[#888]">
            <Loader2 className="w-8 h-8 animate-spin text-brand-purple" />
            <span className="font-mono text-sm">Scanning verification queue...</span>
          </div>
        ) : filtered.length === 0 ? (
          <div className="col-span-full py-20 flex flex-col items-center justify-center gap-4 border border-dashed border-white/10 rounded-2xl">
            <CheckCircle2 className="w-12 h-12 text-[#22C55E]/20" />
            <div className="text-center">
              <p className="text-white font-lexend font-bold">All caught up!</p>
              <p className="text-[#888] text-sm font-mona">No pending verification requests at this time.</p>
            </div>
          </div>
        ) : (
          filtered.map(v => (
            <div key={v.id} className="bg-[#111] border border-white/[0.05] rounded-2xl p-6 hover:border-brand-purple/30 transition-all group relative overflow-hidden">
              <div className="absolute top-0 right-0 w-24 h-24 bg-brand-purple opacity-5 blur-[40px] pointer-events-none" />
              
              <div className="flex items-start gap-5">
                <img 
                  src={v.avatar_url || `https://www.gravatar.com/avatar/000?d=mp&f=y`} 
                  className="w-16 h-16 rounded-2xl border border-white/10 object-cover"
                />
                
                <div className="flex-1 min-w-0">
                  <div className="flex items-start justify-between">
                    <div>
                      <h3 className="text-lg font-lexend font-bold text-white truncate">{v.full_name}</h3>
                      <p className="text-sm font-mono text-brand-purple lowercase">{v.email}</p>
                    </div>
                    <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-amber-500/10 border border-amber-500/20 text-amber-500 text-[10px] font-bold uppercase tracking-wider">
                      <Clock className="w-3 h-3" />
                      Pending Review
                    </div>
                  </div>

                  <div className="mt-6 grid grid-cols-2 gap-4">
                    <div className="flex flex-col gap-1">
                      <span className="text-[10px] font-mono text-[#555] uppercase tracking-widest">Company</span>
                      <div className="flex items-center gap-2 text-white text-sm">
                        <Building2 className="w-3.5 h-3.5 text-[#888]" />
                        <span className="truncate">{v.profile.company_name || 'N/A'}</span>
                      </div>
                    </div>
                    <div className="flex flex-col gap-1">
                      <span className="text-[10px] font-mono text-[#555] uppercase tracking-widest">Industry</span>
                      <div className="flex items-center gap-2 text-white text-sm">
                        <div className="w-1.5 h-1.5 rounded-full bg-brand-purple" />
                        <span className="truncate">{v.profile.industry || 'Not Specified'}</span>
                      </div>
                    </div>
                    <div className="flex flex-col gap-1 col-span-2">
                      <span className="text-[10px] font-mono text-[#555] uppercase tracking-widest">Website</span>
                      <a 
                        href={v.profile.company_website?.startsWith('http') ? v.profile.company_website : `https://${v.profile.company_website}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center gap-2 text-brand-cyan text-sm hover:underline"
                      >
                        <Globe className="w-3.5 h-3.5" />
                        <span className="truncate">{v.profile.company_website || 'No website provided'}</span>
                      </a>
                    </div>
                  </div>

                  <div className="mt-8 flex items-center gap-3">
                    <button 
                      disabled={!!isProcessing}
                      onClick={() => handleAction(v.id, 'verify')}
                      className="flex-1 h-10 rounded-xl bg-[#22C55E] hover:bg-[#16A34A] text-white font-lexend font-bold text-sm transition-all flex items-center justify-center gap-2 disabled:opacity-50 shadow-lg shadow-green-500/10"
                    >
                      {isProcessing === v.id ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}
                      Approve Client
                    </button>
                    <button 
                      disabled={!!isProcessing}
                      onClick={() => handleAction(v.id, 'reject')}
                      className="flex-1 h-10 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-white font-lexend font-bold text-sm transition-all flex items-center justify-center gap-2 disabled:opacity-50"
                    >
                      <XCircle className="w-4 h-4" />
                      Reject
                    </button>
                  </div>
                </div>
              </div>

              <div className="mt-4 pt-4 border-t border-white/[0.03] flex items-center justify-between">
                <span className="text-[10px] font-mono text-[#444]">Request received: {format(new Date(v.created_at), 'MMM d, yyyy HH:mm')}</span>
                <span className="text-[10px] font-mono text-brand-purple">User ID: {v.id.split('-')[0]}...</span>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  )
}

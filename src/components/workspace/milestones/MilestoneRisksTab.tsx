'use client'

import React, { useState } from 'react'
import { AlertTriangle, Plus, CheckCircle2, Shield, ShieldAlert, X, Loader2 } from 'lucide-react'
import type { Milestone, MilestoneRisk } from '@/types/milestone.types'
import { RiskSeverityBadge } from './MilestoneBadges'
import toast from 'react-hot-toast'

interface MilestoneRisksTabProps {
  milestone: Milestone
  workspaceId: string
  myRole: string
  onRefresh: () => void
}

const RISK_STATUS_ICONS: Record<string, React.ReactNode> = {
  open:       <ShieldAlert className="w-4 h-4 text-[#EF4444] shrink-0" />,
  monitoring: <Shield className="w-4 h-4 text-[#F59E0B] shrink-0" />,
  resolved:   <CheckCircle2 className="w-4 h-4 text-[#22C55E] shrink-0" />,
}

export function MilestoneRisksTab({ milestone: m, workspaceId, myRole, onRefresh }: MilestoneRisksTabProps) {
  const risks = m.milestone_risks ?? []
  const [showAddForm, setShowAddForm] = useState(false)
  const [form, setForm] = useState({ title: '', description: '', severity: 'medium', resolution_date: '' })
  const [saving, setSaving] = useState(false)
  const [updating, setUpdating] = useState<string | null>(null)

  const openRisks = risks.filter(r => r.status !== 'resolved')
  const resolvedRisks = risks.filter(r => r.status === 'resolved')

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!form.title.trim()) return
    setSaving(true)
    try {
      const res = await fetch(`/api/workspaces/${workspaceId}/milestones/${m.id}/risks`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...form, resolution_date: form.resolution_date || null }),
      })
      if (!res.ok) throw new Error()
      toast.success('Risk reported')
      setForm({ title: '', description: '', severity: 'medium', resolution_date: '' })
      setShowAddForm(false)
      onRefresh()
    } catch {
      toast.error('Failed to report risk')
    } finally {
      setSaving(false)
    }
  }

  const handleStatusChange = async (riskId: string, newStatus: string) => {
    setUpdating(riskId)
    try {
      const res = await fetch(`/api/workspaces/${workspaceId}/milestones/${m.id}/risks`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ riskId, status: newStatus }),
      })
      if (!res.ok) throw new Error()
      toast.success('Risk updated')
      onRefresh()
    } catch {
      toast.error('Failed to update risk')
    } finally {
      setUpdating(null)
    }
  }

  return (
    <div className="p-5 space-y-4 overflow-y-auto h-full">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <p className="text-[14px] font-lexend font-bold text-white">{openRisks.length} Open Risk{openRisks.length !== 1 ? 's' : ''}</p>
          <p className="text-[11px] font-mona text-white/30">{resolvedRisks.length} resolved</p>
        </div>
        <button
          onClick={() => setShowAddForm(!showAddForm)}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#EF4444]/10 border border-[#EF4444]/30 text-[#EF4444] text-[12px] font-lexend font-semibold hover:bg-[#EF4444]/20 transition-colors"
        >
          <Plus className="w-3.5 h-3.5" />
          Report Risk
        </button>
      </div>

      {/* Add form */}
      {showAddForm && (
        <form onSubmit={handleAdd} className="p-4 rounded-xl bg-[#EF4444]/[0.04] border border-[#EF4444]/20 space-y-3">
          <input
            autoFocus
            value={form.title}
            onChange={e => setForm(p => ({ ...p, title: e.target.value }))}
            placeholder="Risk title *"
            className="w-full bg-white/[0.04] border border-white/[0.08] rounded-lg px-3 py-2 text-[13px] font-mona text-white placeholder-white/20 outline-none focus:border-[#EF4444]/40"
          />
          <textarea
            value={form.description}
            onChange={e => setForm(p => ({ ...p, description: e.target.value }))}
            placeholder="Describe the risk and its potential impact..."
            rows={2}
            className="w-full bg-white/[0.04] border border-white/[0.08] rounded-lg px-3 py-2 text-[13px] font-mona text-white placeholder-white/20 outline-none resize-none focus:border-[#EF4444]/40"
          />
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-[10px] font-mona text-white/30 uppercase tracking-wider mb-1 block">Severity</label>
              <select
                value={form.severity}
                onChange={e => setForm(p => ({ ...p, severity: e.target.value }))}
                className="w-full bg-white/[0.04] border border-white/[0.08] rounded-lg px-3 py-2 text-[13px] font-mona text-white outline-none focus:border-[#EF4444]/40"
              >
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
                <option value="critical">Critical</option>
              </select>
            </div>
            <div>
              <label className="text-[10px] font-mona text-white/30 uppercase tracking-wider mb-1 block">Expected Resolution</label>
              <input
                type="date"
                value={form.resolution_date}
                onChange={e => setForm(p => ({ ...p, resolution_date: e.target.value }))}
                className="w-full bg-white/[0.04] border border-white/[0.08] rounded-lg px-3 py-2 text-[13px] font-mona text-white/70 outline-none focus:border-[#EF4444]/40"
              />
            </div>
          </div>
          <div className="flex gap-2">
            <button type="submit" disabled={saving} className="flex-1 py-2 rounded-lg bg-[#EF4444] text-white text-[13px] font-lexend font-semibold hover:bg-red-600 transition-colors disabled:opacity-50 flex items-center justify-center gap-2">
              {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              Report Risk
            </button>
            <button type="button" onClick={() => setShowAddForm(false)} className="px-4 py-2 rounded-lg border border-white/10 text-white/50 text-[13px] font-lexend hover:text-white transition-colors">
              Cancel
            </button>
          </div>
        </form>
      )}

      {/* Open risks */}
      {openRisks.length > 0 && (
        <div className="space-y-2">
          {openRisks.map(risk => (
            <RiskCard key={risk.id} risk={risk} onStatusChange={handleStatusChange} updating={updating === risk.id} myRole={myRole} />
          ))}
        </div>
      )}

      {/* Resolved */}
      {resolvedRisks.length > 0 && (
        <div className="space-y-2">
          <p className="text-[10px] font-lexend uppercase tracking-wider text-white/20 pt-2">Resolved</p>
          {resolvedRisks.map(risk => (
            <RiskCard key={risk.id} risk={risk} onStatusChange={handleStatusChange} updating={updating === risk.id} myRole={myRole} resolved />
          ))}
        </div>
      )}

      {risks.length === 0 && !showAddForm && (
        <div className="flex flex-col items-center justify-center py-12 text-center">
          <div className="w-10 h-10 rounded-xl bg-[#22C55E]/[0.06] border border-[#22C55E]/20 flex items-center justify-center mb-3">
            <Shield className="w-5 h-5 text-[#22C55E]" />
          </div>
          <p className="text-[13px] font-mona text-white/30">No risks reported</p>
          <p className="text-[11px] font-mona text-white/20 mt-1">This milestone is currently risk-free</p>
        </div>
      )}
    </div>
  )
}

function RiskCard({ risk, onStatusChange, updating, myRole, resolved = false }: {
  risk: MilestoneRisk
  onStatusChange: (id: string, status: string) => void
  updating: boolean
  myRole: string
  resolved?: boolean
}) {
  const canEdit = myRole === 'owner' || myRole === 'admin'

  return (
    <div className={`rounded-xl border p-4 space-y-2 transition-all ${resolved ? 'border-white/[0.05] bg-white/[0.01] opacity-60' : 'border-white/[0.07] bg-white/[0.02]'}`}>
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-2">
          {RISK_STATUS_ICONS[risk.status]}
          <div>
            <p className={`text-[13px] font-lexend font-semibold ${resolved ? 'text-white/40 line-through' : 'text-white'}`}>{risk.title}</p>
            {risk.owner && (
              <p className="text-[11px] font-mona text-white/30 mt-0.5">Owner: {risk.owner.full_name}</p>
            )}
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <RiskSeverityBadge severity={risk.severity} />
          {!resolved && canEdit && (
            <div className="flex gap-1">
              {risk.status !== 'monitoring' && (
                <button onClick={() => onStatusChange(risk.id, 'monitoring')} disabled={updating} className="px-2 py-0.5 text-[10px] rounded border border-[#F59E0B]/20 text-[#F59E0B] hover:bg-[#F59E0B]/10 transition-colors font-lexend">
                  Monitor
                </button>
              )}
              <button onClick={() => onStatusChange(risk.id, 'resolved')} disabled={updating} className="px-2 py-0.5 text-[10px] rounded border border-[#22C55E]/20 text-[#22C55E] hover:bg-[#22C55E]/10 transition-colors font-lexend flex items-center gap-1">
                {updating ? <Loader2 className="w-3 h-3 animate-spin" /> : <CheckCircle2 className="w-3 h-3" />}
                Resolve
              </button>
            </div>
          )}
        </div>
      </div>
      {risk.description && <p className="text-[12px] font-mona text-white/40 pl-6">{risk.description}</p>}
      {risk.resolution_date && !resolved && (
        <p className="text-[11px] font-mona text-white/25 pl-6">Expected resolution: {new Date(risk.resolution_date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}</p>
      )}
    </div>
  )
}

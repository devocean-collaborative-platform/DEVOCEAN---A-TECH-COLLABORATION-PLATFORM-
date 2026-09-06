'use client'

import React, { useState } from 'react'
import { X, Target, Calendar, Users, ListPlus, Loader2 } from 'lucide-react'
import toast from 'react-hot-toast'
import type { MilestonePriority } from '@/types/milestone.types'

interface CreateMilestoneModalProps {
  isOpen: boolean
  onClose: () => void
  workspaceId: string
  members: Array<{ id: string; full_name: string | null; avatar_url: string | null }>
  onSuccess: () => void
}

export function CreateMilestoneModal({ isOpen, onClose, workspaceId, members, onSuccess }: CreateMilestoneModalProps) {
  const [saving, setSaving] = useState(false)
  
  const [form, setForm] = useState({
    name: '',
    objective: '',
    description: '',
    owner_id: '',
    supporting_member_ids: [] as string[],
    start_date: '',
    target_date: '',
    priority: 'medium' as MilestonePriority,
    health: 'on_track' as any,
  })

  // Deliverables simplified structure for initial creation
  const [deliverables, setDeliverables] = useState<Array<{ name: string; id: string }>>([
    { name: '', id: Math.random().toString() }
  ])

  if (!isOpen) return null

  const defaultForm = {
    name: '',
    objective: '',
    description: '',
    owner_id: '',
    supporting_member_ids: [] as string[],
    start_date: '',
    target_date: '',
    priority: 'medium' as MilestonePriority,
    health: 'on_track' as any,
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!form.name.trim()) {
      toast.error('Milestone name is required')
      return
    }

    setSaving(true)
    try {
      const validDeliverables = deliverables.filter(d => d.name.trim()).map(d => ({ name: d.name }))

      const res = await fetch(`/api/workspaces/${workspaceId}/milestones`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...form,
          start_date: form.start_date || null,
          target_date: form.target_date || null,
          owner_id: form.owner_id || null,
          deliverables: validDeliverables
        })
      })

      if (!res.ok) {
        const data = await res.json()
        throw new Error(data.error || 'Failed to create')
      }

      toast.success('✅ Milestone created successfully!')
      // Reset form
      setForm(defaultForm)
      setDeliverables([{ name: '', id: Math.random().toString() }])
      onSuccess()
    } catch (err: any) {
      toast.error(err.message || 'Failed to create milestone')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-3 sm:p-6 font-[Manrope,sans-serif]">
      <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={() => !saving && onClose()} />
      
      <div className="relative w-full max-w-2xl max-h-[92vh] bg-[#0A0A0A] border border-white/[0.08] shadow-2xl rounded-md flex flex-col overflow-hidden">
        
        {/* Header */}
        <div className="flex items-center justify-between p-4 sm:p-5 border-b border-white/[0.05] bg-[#0D0D0D]">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-sm bg-white/[0.05] border border-white/10 flex items-center justify-center">
              <Target className="w-4 h-4 text-white" />
            </div>
            <div>
              <h2 className="text-[14px] font-bold text-white leading-tight">Create Milestone</h2>
              <p className="text-[10px] text-white/40">Define a major project outcome</p>
            </div>
          </div>
          <button onClick={onClose} disabled={saving} className="p-2 text-white/30 hover:text-white transition-colors rounded-sm hover:bg-white/5">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Form Area */}
        <div className="flex-1 overflow-y-auto custom-scrollbar p-6">
          <form id="create-milestone-form" onSubmit={handleSubmit} className="space-y-6">
            
            {/* Basic Info */}
            <div className="space-y-4">
              <h3 className="text-[11px] font-lexend font-semibold text-white/30 uppercase tracking-widest flex items-center gap-2">
                Basic Information
              </h3>
              
              <div>
                <label className="text-[11px] font-mona text-white/50 mb-1.5 block">Milestone Name *</label>
                <input
                  autoFocus
                  required
                  value={form.name}
                  onChange={e => setForm(p => ({ ...p, name: e.target.value }))}
                  placeholder="e.g., Team Workspace Beta"
                  className="w-full bg-white/[0.02] border border-white/[0.08] rounded-xl px-4 py-2.5 text-[14px] font-mona text-white outline-none focus:border-[#7B2FFF]/50 focus:bg-white/[0.04] transition-all"
                />
              </div>

              <div>
                <label className="text-[11px] font-mona text-white/50 mb-1.5 block">Objective / Expected Outcome</label>
                <textarea
                  value={form.objective}
                  onChange={e => setForm(p => ({ ...p, objective: e.target.value }))}
                  placeholder="What does success look like for this milestone?"
                  rows={3}
                  className="w-full bg-white/[0.02] border border-white/[0.08] rounded-xl px-4 py-2.5 text-[14px] font-mona text-white outline-none focus:border-[#7B2FFF]/50 focus:bg-white/[0.04] transition-all resize-none"
                />
              </div>
            </div>

            {/* Accountability */}
            <div className="space-y-4 pt-4 border-t border-white/[0.04]">
              <h3 className="text-[11px] font-lexend font-semibold text-white/30 uppercase tracking-widest flex items-center gap-2">
                <Users className="w-3.5 h-3.5" /> Accountability
              </h3>
              
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="text-[11px] font-mona text-white/50 mb-1.5 block">Milestone Owner</label>
                  <select
                    value={form.owner_id}
                    onChange={e => setForm(p => ({ ...p, owner_id: e.target.value }))}
                    className="w-full bg-white/[0.02] border border-white/[0.08] rounded-xl px-3 py-2.5 text-[13px] font-mona text-white outline-none focus:border-[#7B2FFF]/50 custom-select"
                  >
                    <option value="" className="bg-[#111]">Unassigned</option>
                    {members.map(m => (
                      <option key={m.id} value={m.id} className="bg-[#111]">{m.full_name}</option>
                    ))}
                  </select>
                  <p className="text-[10px] text-white/30 mt-1.5 font-mona">The person accountable for delivery.</p>
                </div>

                <div>
                  <label className="text-[11px] font-mona text-white/50 mb-1.5 block">Priority</label>
                  <select
                    value={form.priority}
                    onChange={e => setForm(p => ({ ...p, priority: e.target.value as any }))}
                    className="w-full bg-white/[0.02] border border-white/[0.08] rounded-xl px-3 py-2.5 text-[13px] font-mona text-white outline-none focus:border-[#7B2FFF]/50 custom-select"
                  >
                    <option value="low" className="bg-[#111]">Low</option>
                    <option value="medium" className="bg-[#111]">Medium</option>
                    <option value="high" className="bg-[#111]">High</option>
                    <option value="critical" className="bg-[#111]">Critical</option>
                  </select>
                </div>
              </div>
            </div>

            {/* Schedule */}
            <div className="space-y-4 pt-4 border-t border-white/[0.04]">
              <h3 className="text-[11px] font-lexend font-semibold text-white/30 uppercase tracking-widest flex items-center gap-2">
                <Calendar className="w-3.5 h-3.5" /> Schedule
              </h3>
              
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-[11px] font-mona text-white/50 mb-1.5 block">Start Date</label>
                  <input
                    type="date"
                    value={form.start_date}
                    onChange={e => setForm(p => ({ ...p, start_date: e.target.value }))}
                    className="w-full bg-white/[0.02] border border-white/[0.08] rounded-xl px-3 py-2.5 text-[13px] font-mona text-white/70 outline-none focus:border-[#7B2FFF]/50"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-mona text-white/50 mb-1.5 block">Target Date</label>
                  <input
                    type="date"
                    value={form.target_date}
                    onChange={e => setForm(p => ({ ...p, target_date: e.target.value }))}
                    className="w-full bg-white/[0.02] border border-white/[0.08] rounded-xl px-3 py-2.5 text-[13px] font-mona text-white/70 outline-none focus:border-[#7B2FFF]/50"
                  />
                </div>
              </div>
            </div>

            {/* Deliverables */}
            <div className="space-y-4 pt-4 border-t border-white/[0.04]">
              <h3 className="text-[11px] font-lexend font-semibold text-white/30 uppercase tracking-widest flex items-center justify-between">
                <span className="flex items-center gap-2"><ListPlus className="w-3.5 h-3.5" /> Initial Deliverables</span>
              </h3>
              <p className="text-[11px] font-mona text-white/40 -mt-2">Add the major outcomes required to complete this milestone. You can link existing tasks to these later.</p>
              
              <div className="space-y-2">
                {deliverables.map((d, i) => (
                  <div key={d.id} className="flex items-center gap-2">
                    <div className="w-6 text-[10px] text-white/20 text-center font-mona">{i + 1}.</div>
                    <input
                      value={d.name}
                      onChange={e => {
                        const newD = [...deliverables]
                        newD[i].name = e.target.value
                        setDeliverables(newD)
                      }}
                      placeholder="e.g., Auth UI Component"
                      className="flex-1 bg-white/[0.02] border border-white/[0.08] rounded-lg px-3 py-2 text-[13px] font-mona text-white outline-none focus:border-[#7B2FFF]/50"
                    />
                    <button
                      type="button"
                      onClick={() => setDeliverables(deliverables.filter(item => item.id !== d.id))}
                      className="p-2 text-white/30 hover:text-red-400 transition-colors"
                      disabled={deliverables.length === 1}
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                ))}
                
                <button
                  type="button"
                  onClick={() => setDeliverables([...deliverables, { name: '', id: Math.random().toString() }])}
                  className="ml-8 text-[11px] font-lexend font-semibold text-[#60A5FA] hover:text-[#93C5FD] transition-colors mt-2"
                >
                  + Add another deliverable
                </button>
              </div>
            </div>

          </form>
        </div>

        {/* Footer Actions */}
        <div className="p-5 border-t border-white/[0.04] bg-[#0D0D0D] flex items-center justify-end gap-3 shrink-0">
          <button 
            type="button" 
            onClick={onClose} 
            disabled={saving}
            className="px-5 py-2.5 rounded-xl text-[13px] font-lexend font-semibold text-white/50 hover:text-white hover:bg-white/5 transition-all"
          >
            Cancel
          </button>
          <button
            type="submit"
            form="create-milestone-form"
            disabled={saving || !form.name.trim()}
            className="px-6 py-2.5 rounded-xl bg-[#7B2FFF] hover:bg-[#6920e0] text-white text-[13px] font-lexend font-bold transition-all disabled:opacity-50 flex items-center gap-2 shadow-[0_0_20px_rgba(123,47,255,0.2)]"
          >
            {saving && <Loader2 className="w-4 h-4 animate-spin" />}
            Create Milestone
          </button>
        </div>

      </div>
    </div>
  )
}

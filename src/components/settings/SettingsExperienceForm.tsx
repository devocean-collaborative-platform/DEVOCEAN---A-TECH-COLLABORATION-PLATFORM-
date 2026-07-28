'use client'

import React, { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Plus, Trash2, ToggleLeft, ToggleRight } from 'lucide-react'
import { toast } from 'sonner'
import { Input } from './SettingsIdentityForm'
import { ShinyButton } from '@/components/ui/ShinyButton'

interface Experience {
  id: string
  company: string
  role: string
  start_date: string
  end_date: string | null
  is_current: boolean
  description: string | null
  tech_stack?: string[] | null
}

interface Props {
  experience: Experience[]
  userId: string
}

const BLANK = { company: '', role: '', start_date: '', end_date: '', is_current: false, description: '', tech_stack_str: '' }

function formatForDisplay(exp: Experience) {
  const start = exp.start_date
    ? new Date(exp.start_date).toLocaleDateString('en-US', { month: 'short', year: 'numeric' })
    : ''
  const end = exp.is_current
    ? 'Present'
    : exp.end_date
      ? new Date(exp.end_date).toLocaleDateString('en-US', { month: 'short', year: 'numeric' })
      : ''
  return `${start} — ${end} • Full-time`
}

export default function SettingsExperienceForm({ experience: initExp, userId }: Props) {
  const [experience, setExperience] = useState(initExp)
  const [addingNew, setAddingNew] = useState(false)
  const [form, setForm] = useState(BLANK)
  const [saving, setSaving] = useState(false)
  const router = useRouter()

  const handleAdd = async () => {
    if (!form.role || !form.company) {
      toast.error('Role and company are required.')
      return
    }
    setSaving(true)
    try {
      const res = await fetch('/api/users/experience', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          role: form.role,
          company: form.company,
          start_date: form.start_date || new Date().toISOString().split('T')[0],
          end_date: form.is_current ? null : (form.end_date || null),
          is_current: form.is_current,
          description: form.description || null,
          tech_stack: form.tech_stack_str.split(',').map(s => s.trim()).filter(Boolean),
        }),
      })
      if (!res.ok) { const b = await res.json().catch(()=>({})); throw new Error(b?.error || `Error ${res.status}`) }
      const { item } = await res.json()
      setExperience(prev => [item, ...prev])
      setForm(BLANK)
      setAddingNew(false)
      toast.success('Experience added!')
      router.refresh()
    } catch (err: unknown) {
      toast.error(`Failed to add: ${err instanceof Error ? err.message : 'Unknown error'}`)
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async (id: string) => {
    setExperience(prev => prev.filter(e => e.id !== id))
    try {
      const dr = await fetch(`/api/users/experience?id=${id}`, { method: 'DELETE' })
      if (!dr.ok) throw new Error('Delete failed')
      toast.success('Experience removed.')
      router.refresh()
    } catch {
      toast.error('Failed to remove.')
      setExperience(initExp)
    }
  }

  return (
    <div className="space-y-8">
      <div>
        <div className="flex items-center justify-between mb-5">
          <h2 className="text-xl font-bold text-white pl-4 border-l-4 border-purple-500">Experience</h2>
          <button
            onClick={() => setAddingNew(true)}
            className="flex items-center gap-1.5 text-sm font-semibold text-purple-400 hover:text-purple-300 border border-purple-500/30 px-3 py-1.5 rounded-full transition-colors"
          >
            <Plus className="w-3.5 h-3.5" /> Add Role
          </button>
        </div>

        <div className="bg-[#1b1b20] border border-white/5 rounded-2xl shadow-[12px_12px_24px_rgba(0,0,0,0.6),-8px_-8px_16px_rgba(255,255,255,0.01)] p-6 space-y-4">
          {/* Existing entries */}
          {experience.map((exp) => (
            <div key={exp.id} className="relative p-4 rounded-xl bg-[#1b1b20] border border-white/5 shadow-[4px_4px_10px_rgba(0,0,0,0.5),-4px_-4px_10px_rgba(255,255,255,0.01)] group transition-all duration-300">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mb-3">
                <input
                  readOnly
                  value={`${exp.role} @ ${exp.company}`}
                  className="bg-[#1b1b20] border border-white/5 rounded-lg px-4 py-2.5 text-white text-sm shadow-[inset_1px_1px_3px_rgba(0,0,0,0.4)] focus:outline-none"
                />
                <input
                  readOnly
                  value={formatForDisplay(exp)}
                  className="bg-[#1b1b20] border border-white/5 rounded-lg px-4 py-2.5 text-gray-400 text-sm shadow-[inset_1px_1px_3px_rgba(0,0,0,0.4)] focus:outline-none"
                />
              </div>
              {exp.description && (
                <textarea
                  readOnly
                  value={exp.description}
                  rows={2}
                  className="w-full bg-[#1b1b20] border border-white/5 rounded-lg px-4 py-2.5 text-gray-400 text-xs shadow-[inset_1px_1px_3px_rgba(0,0,0,0.4)] resize-none focus:outline-none leading-relaxed"
                />
              )}
              {exp.tech_stack && exp.tech_stack.length > 0 && (
                <div className="flex flex-wrap gap-1 mt-2">
                  {exp.tech_stack.map(tech => (
                    <span key={tech} className="px-2 py-0.5 rounded border border-white/10 bg-white/5 text-[10px] text-gray-300 font-semibold uppercase tracking-wider">
                      {tech}
                    </span>
                  ))}
                </div>
              )}
              <button
                onClick={() => handleDelete(exp.id)}
                className="absolute top-3 right-3 text-gray-600 hover:text-red-400 opacity-0 group-hover:opacity-100 transition-all"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ))}

          {/* Add new form */}
          {addingNew && (
            <div className="p-4 rounded-xl border border-purple-500/20 bg-[#1b1b20] shadow-[inset_4px_4px_10px_rgba(0,0,0,0.5)] space-y-3">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <Input
                  value={form.role}
                  onChange={v => setForm({ ...form, role: v })}
                  placeholder="Senior AI Engineer @ TechCorp India"
                />
                <Input
                  value={form.start_date}
                  onChange={v => setForm({ ...form, start_date: v })}
                  placeholder="Start date (YYYY-MM)"
                  type="month"
                />
                <div className="md:col-span-2">
                  <Input
                    value={form.company}
                    onChange={v => setForm({ ...form, company: v })}
                    placeholder="Company name"
                  />
                </div>
                {!form.is_current && (
                  <Input
                    value={form.end_date}
                    onChange={v => setForm({ ...form, end_date: v })}
                    placeholder="End date (YYYY-MM)"
                    type="month"
                  />
                )}
              </div>

              <textarea
                rows={3}
                value={form.description}
                onChange={e => setForm({ ...form, description: e.target.value })}
                placeholder="Describe your role, key achievements, impact..."
                className="w-full bg-[#1b1b20] border border-white/5 rounded-xl px-4 py-2.5 text-white text-sm placeholder:text-gray-600 shadow-[inset_2px_2px_5px_rgba(0,0,0,0.4)] focus:outline-none focus:border-white/20 transition-all resize-none"
              />

              <Input
                value={form.tech_stack_str}
                onChange={v => setForm({ ...form, tech_stack_str: v })}
                placeholder="Tech Stack (comma separated e.g. React, Node.js, AWS)"
              />

              <div className="flex items-center justify-between">
                <label className="flex items-center gap-2 text-sm text-gray-400 cursor-pointer select-none">
                  <button
                    type="button"
                    onClick={() => setForm({ ...form, is_current: !form.is_current })}
                  >
                    {form.is_current
                      ? <ToggleRight className="w-8 h-8 text-purple-400" />
                      : <ToggleLeft className="w-8 h-8 text-gray-500" />
                    }
                  </button>
                  Currently working here
                </label>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => { setAddingNew(false); setForm(BLANK) }}
                    className="px-4 py-2 text-sm text-gray-400 hover:text-white transition-colors"
                  >
                    Cancel
                  </button>
                  <ShinyButton onClick={handleAdd} disabled={saving} className="!rounded-lg !text-sm !px-4 !py-2">
                    {saving ? 'Saving…' : 'Save Role'}
                  </ShinyButton>
                </div>
              </div>
            </div>
          )}

          {experience.length === 0 && !addingNew && (
            <p className="text-sm text-gray-600 text-center py-4">No experience added yet.</p>
          )}
        </div>
      </div>
    </div>
  )
}


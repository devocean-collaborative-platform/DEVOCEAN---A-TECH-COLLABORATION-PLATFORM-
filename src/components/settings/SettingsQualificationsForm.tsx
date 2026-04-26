'use client'

import React, { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Plus, Trash2, ToggleLeft, ToggleRight } from 'lucide-react'
import { toast } from 'sonner'
import { SectionBlock, Field, Input } from './SettingsIdentityForm'
import { ShinyButton } from '@/components/ui/ShinyButton'

interface Education {
  id: string
  institution: string
  degree: string | null
  field: string | null
  start_year: number | null
  end_year: number | null
  is_current: boolean
}

interface Certificate {
  id: string
  title: string
  description: string | null
  image_url: string | null
  issuer: string | null
  duration: string | null
  issued_at: string | null
}

interface Props {
  education: Education[]
  certificates: Certificate[]
  userId: string
}

const BLANK_EDU = { institution: '', degree: '', field: '', start_year: '', end_year: '', is_current: false }

export default function SettingsQualificationsForm({ education: initEdu, certificates: initCerts, userId }: Props) {
  const [education, setEducation] = useState(initEdu)
  const [addingEdu, setAddingEdu] = useState(false)
  const [newEdu, setNewEdu] = useState(BLANK_EDU)
  const [saving, setSaving] = useState(false)
  const router = useRouter()

  const handleAddEdu = async () => {
    if (!newEdu.institution || !newEdu.degree) {
      toast.error('Institution and degree are required.')
      return
    }
    setSaving(true)
    try {
      const res = await fetch('/api/users/education', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          institution: newEdu.institution,
          degree: newEdu.degree,
          field: newEdu.field,
          start_year: newEdu.start_year ? parseInt(newEdu.start_year) : null,
          end_year: newEdu.is_current ? null : (newEdu.end_year ? parseInt(newEdu.end_year) : null),
          is_current: newEdu.is_current,
        }),
      })
      if (!res.ok) throw new Error()
      const { item } = await res.json()
      setEducation(prev => [item, ...prev])
      setNewEdu(BLANK_EDU)
      setAddingEdu(false)
      toast.success('Qualification added!')
      router.refresh()
    } catch {
      toast.error('Failed to add qualification.')
    } finally {
      setSaving(false)
    }
  }

  const handleDeleteEdu = async (id: string) => {
    setEducation(prev => prev.filter(e => e.id !== id))
    try {
      await fetch(`/api/users/education?id=${id}`, { method: 'DELETE' })
      router.refresh()
    } catch {
      toast.error('Failed to delete.')
      setEducation(initEdu)
    }
  }

  return (
    <div className="space-y-8">
      <div>
        <div className="flex items-center justify-between mb-5">
          <h2 className="text-xl font-bold text-white pl-4 border-l-4 border-purple-500">Qualifications</h2>
          <button
            onClick={() => setAddingEdu(true)}
            className="flex items-center gap-1.5 text-sm font-semibold text-purple-400 hover:text-purple-300 border border-purple-500/30 px-3 py-1.5 rounded-full transition-colors"
          >
            <Plus className="w-3.5 h-3.5" /> Add New
          </button>
        </div>

        <div className="bg-[#1b1b20] border border-white/5 rounded-2xl shadow-[12px_12px_24px_rgba(0,0,0,0.6),-8px_-8px_16px_rgba(255,255,255,0.01)] p-6 space-y-4">
          {/* Existing entries */}
          {education.map((edu) => (
            <div key={edu.id} className="relative p-4 rounded-xl bg-[#1b1b20] border border-white/5 shadow-[4px_4px_10px_rgba(0,0,0,0.5),-4px_-4px_10px_rgba(255,255,255,0.01)] group transition-all duration-300">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <input
                  readOnly
                  value={edu.degree || ''}
                  className="bg-[#1b1b20] border border-white/5 rounded-lg px-4 py-2.5 text-white text-sm shadow-[inset_1px_1px_3px_rgba(0,0,0,0.4)] focus:outline-none"
                  placeholder="Degree"
                />
                <input
                  readOnly
                  value={edu.institution}
                  className="bg-[#1b1b20] border border-white/5 rounded-lg px-4 py-2.5 text-white text-sm shadow-[inset_1px_1px_3px_rgba(0,0,0,0.4)] focus:outline-none"
                  placeholder="Institution"
                />
                <input
                  readOnly
                  value={`${edu.start_year || ''} — ${edu.is_current ? 'Present' : (edu.end_year || '')}`}
                  className="bg-[#1b1b20] border border-white/5 rounded-lg px-4 py-2.5 text-white text-sm shadow-[inset_1px_1px_3px_rgba(0,0,0,0.4)] focus:outline-none"
                />
                <div className="flex items-center gap-3">
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-yellow-500 bg-yellow-500/10 border border-yellow-500/20 px-3 py-1.5 rounded-full">
                    ✓ Verified Qualification
                  </span>
                </div>
              </div>
              <button
                onClick={() => handleDeleteEdu(edu.id)}
                className="absolute top-3 right-3 text-gray-600 hover:text-red-400 opacity-0 group-hover:opacity-100 transition-all"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ))}

          {/* Add new entry form */}
          {addingEdu && (
            <div className="p-4 rounded-xl border border-purple-500/20 bg-[#1b1b20] shadow-[inset_4px_4px_10px_rgba(0,0,0,0.5)] space-y-3">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <Input
                  value={newEdu.degree}
                  onChange={v => setNewEdu({ ...newEdu, degree: v })}
                  placeholder="Masters in Artificial Intelligence"
                />
                <Input
                  value={newEdu.institution}
                  onChange={v => setNewEdu({ ...newEdu, institution: v })}
                  placeholder="Indian Institute of Technology (IIT), Delhi"
                />
                <Input
                  value={newEdu.start_year}
                  onChange={v => setNewEdu({ ...newEdu, start_year: v })}
                  placeholder="2019"
                  type="number"
                />
                <Input
                  value={newEdu.end_year}
                  onChange={v => setNewEdu({ ...newEdu, end_year: v })}
                  placeholder="2021 (or leave blank if current)"
                  type="number"
                />
              </div>
              <div className="flex items-center justify-between">
                <label className="flex items-center gap-2 text-sm text-gray-400 cursor-pointer select-none">
                  <button
                    type="button"
                    onClick={() => setNewEdu({ ...newEdu, is_current: !newEdu.is_current })}
                    className="text-purple-400"
                  >
                    {newEdu.is_current
                      ? <ToggleRight className="w-8 h-8 text-purple-400" />
                      : <ToggleLeft className="w-8 h-8 text-gray-500" />
                    }
                  </button>
                  Currently Enrolled
                </label>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => { setAddingEdu(false); setNewEdu(BLANK_EDU) }}
                    className="px-4 py-2 text-sm text-gray-400 hover:text-white transition-colors"
                  >
                    Cancel
                  </button>
                  <ShinyButton onClick={handleAddEdu} disabled={saving} className="!rounded-lg !text-sm !px-4 !py-2">
                    {saving ? 'Saving…' : 'Save'}
                  </ShinyButton>
                </div>
              </div>
            </div>
          )}

          {education.length === 0 && !addingEdu && (
            <p className="text-sm text-gray-600 text-center py-4">No qualifications added yet.</p>
          )}
        </div>
      </div>
    </div>
  )
}


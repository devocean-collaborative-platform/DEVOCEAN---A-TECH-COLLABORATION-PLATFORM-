'use client'

import React, { useState } from 'react'
import { useRouter } from 'next/navigation'
import { X, Plus } from 'lucide-react'
import { toast } from 'sonner'
import { useQueryClient } from '@tanstack/react-query'
import { SectionBlock, SaveBar } from './SettingsIdentityForm'
import { ShinyButton } from '@/components/ui/ShinyButton'

interface TechItem {
  id: string
  tech: string
  proficiency: string
}

interface SkillItem {
  id: string
  skill: string
  category: string | null
  proficiency: string
}

interface SettingsTechFormProps {
  techStack: TechItem[]
  skills: SkillItem[]
  userId: string
}

const PROFICIENCY_COLOR: Record<string, string> = {
  expert:       '#22C55E',
  intermediate: '#F97316',
  beginner:     '#64748B',
}

export default function SettingsTechForm({ techStack: initialStack, skills: initialSkills, userId }: SettingsTechFormProps) {
  const [stack, setStack] = useState(initialStack)
  const [newTech, setNewTech] = useState('')
  const [newProficiency, setNewProficiency] = useState('intermediate')
  const [adding, setAdding] = useState(false)
  const router = useRouter()
  const queryClient = useQueryClient()

  const handleAddTech = async () => {
    if (!newTech.trim()) return
    setAdding(true)
    try {
      const res = await fetch('/api/users/tech-stack', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ tech: newTech.trim(), proficiency: newProficiency }),
      })
      if (!res.ok) throw new Error()
      const data = await res.json()
      setStack(prev => [...prev, data.item])
      setNewTech('')
      toast.success(`${newTech} added to your stack!`)
      queryClient.invalidateQueries({ queryKey: ['myProfile'] })
      router.refresh()
    } catch {
      toast.error('Failed to add technology.')
    } finally {
      setAdding(false)
    }
  }

  const handleRemoveTech = async (id: string, tech: string) => {
    setStack(prev => prev.filter(t => t.id !== id))
    try {
      await fetch(`/api/users/tech-stack/${id}`, { method: 'DELETE' })
      toast.success(`${tech} removed.`)
      queryClient.invalidateQueries({ queryKey: ['myProfile'] })
      router.refresh()
    } catch {
      toast.error('Failed to remove.')
      setStack(prev => [...prev, initialStack.find(t => t.id === id)!])
    }
  }

  return (
    <div className="space-y-8">
      <SectionBlock title="Tech & Skills" accentLeft>
        {/* Current Stack */}
        <div className="flex flex-wrap gap-2 mb-6 min-h-[40px]">
          {stack.map((item) => {
            const color = PROFICIENCY_COLOR[item.proficiency] || '#6B7280'
            return (
              <span
                key={item.id}
                className="flex items-center gap-2 px-3 py-1.5 rounded-lg border text-sm font-semibold shadow-[inset_1px_1px_3px_rgba(0,0,0,0.4)]"
                style={{ color, borderColor: `${color}30`, backgroundColor: `${color}05` }}
              >
                {item.tech}
                <span
                  className="text-[9px] font-bold uppercase tracking-wider opacity-60"
                >
                  {item.proficiency}
                </span>
                <button
                  onClick={() => handleRemoveTech(item.id, item.tech)}
                  className="ml-1 text-gray-500 hover:text-white transition-colors"
                >
                  <X className="w-3 h-3" />
                </button>
              </span>
            )
          })}
          {stack.length === 0 && (
            <p className="text-sm text-gray-600">No technologies added yet.</p>
          )}
        </div>

        {/* Add new tech */}
        <div className="flex flex-col sm:flex-row gap-3 items-end">
          <div className="flex-1">
            <label className="text-xs font-medium text-gray-500 mb-1.5 block">Technology name...</label>
            <input
              type="text"
              value={newTech}
              onChange={e => setNewTech(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && handleAddTech()}
              placeholder="e.g. PyTorch, TypeScript, Kubernetes..."
              className="w-full bg-[#1b1b20] border border-white/5 rounded-lg px-4 py-2.5 text-white placeholder:text-gray-600 shadow-[inset_2px_2px_5px_rgba(0,0,0,0.4)] focus:outline-none focus:border-white/20 transition-all"
            />
          </div>
          <div className="w-full sm:w-36">
            <label className="text-xs font-medium text-gray-500 mb-1.5 block">Proficiency</label>
            <select
              value={newProficiency}
              onChange={e => setNewProficiency(e.target.value)}
              className="w-full bg-[#1b1b20] border border-white/5 rounded-lg px-3 py-2.5 text-white shadow-[inset_2px_2px_5px_rgba(0,0,0,0.4)] focus:outline-none focus:border-white/20 appearance-none transition-all"
            >
              <option value="expert">Expert</option>
              <option value="intermediate">Intermediate</option>
              <option value="beginner">Beginner</option>
            </select>
          </div>
          <ShinyButton
            onClick={handleAddTech}
            disabled={adding || !newTech.trim()}
            className="!rounded-lg !text-sm !px-5 !py-2.5 shrink-0 disabled:opacity-50"
          >
            <Plus className="w-4 h-4 mr-1 inline" />
            Add to Stack
          </ShinyButton>
        </div>
      </SectionBlock>
    </div>
  )
}


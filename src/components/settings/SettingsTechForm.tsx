'use client'

import React, { useState } from 'react'
import { useRouter } from 'next/navigation'
import { X, Plus, Link as LinkIcon } from 'lucide-react'
import { toast } from 'sonner'
import { useQueryClient } from '@tanstack/react-query'
import { SectionBlock } from './SettingsIdentityForm'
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

interface LanguageItem {
  id: string
  language: string
  proficiency: string
}

interface HobbyItem {
  id: string
  title: string
  description: string | null
  link_url: string | null
}

interface SettingsTechFormProps {
  techStack: TechItem[]
  skills: SkillItem[]
  languages?: LanguageItem[]
  hobbies?: HobbyItem[]
  userId: string
}

const PROFICIENCY_COLOR: Record<string, string> = {
  expert:       '#22C55E',
  intermediate: '#F97316',
  beginner:     '#64748B',
}

const LANG_PROF_COLOR: Record<string, string> = {
  Native:   '#22C55E',
  Fluent:   '#3B82F6',
  Beginner: '#F97316',
}

export default function SettingsTechForm({ 
  techStack: initialStack, 
  skills: initialSkills, 
  languages: initialLanguages = [], 
  hobbies: initialHobbies = [], 
  userId 
}: SettingsTechFormProps) {
  const [stack, setStack] = useState(initialStack)
  const [newTech, setNewTech] = useState('')
  const [newProficiency, setNewProficiency] = useState('intermediate')
  const [addingTech, setAddingTech] = useState(false)

  const [langs, setLangs] = useState(initialLanguages)
  const [newLang, setNewLang] = useState('')
  const [newLangProficiency, setNewLangProficiency] = useState('Fluent')
  const [addingLang, setAddingLang] = useState(false)

  const [hobbiesList, setHobbiesList] = useState(initialHobbies)
  const [newHobbyTitle, setNewHobbyTitle] = useState('')
  const [newHobbyDesc, setNewHobbyDesc] = useState('')
  const [newHobbyLink, setNewHobbyLink] = useState('')
  const [addingHobby, setAddingHobby] = useState(false)

  const router = useRouter()
  const queryClient = useQueryClient()

  const handleAddTech = async () => {
    if (!newTech.trim()) return
    setAddingTech(true)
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
      setAddingTech(false)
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

  const handleAddLang = async () => {
    if (!newLang.trim()) return
    setAddingLang(true)
    try {
      const res = await fetch('/api/users/languages', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ language: newLang.trim(), proficiency: newLangProficiency }),
      })
      if (!res.ok) throw new Error()
      const data = await res.json()
      setLangs(prev => [...prev, data.item])
      setNewLang('')
      toast.success(`${newLang} added!`)
      queryClient.invalidateQueries({ queryKey: ['myProfile'] })
      router.refresh()
    } catch {
      toast.error('Failed to add language.')
    } finally {
      setAddingLang(false)
    }
  }

  const handleRemoveLang = async (id: string, lang: string) => {
    setLangs(prev => prev.filter(t => t.id !== id))
    try {
      await fetch(`/api/users/languages/${id}`, { method: 'DELETE' })
      toast.success(`${lang} removed.`)
      queryClient.invalidateQueries({ queryKey: ['myProfile'] })
      router.refresh()
    } catch {
      toast.error('Failed to remove language.')
      setLangs(prev => [...prev, initialLanguages.find(t => t.id === id)!])
    }
  }

  const handleAddHobby = async () => {
    if (!newHobbyTitle.trim()) return
    setAddingHobby(true)
    try {
      const res = await fetch('/api/users/hobbies', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          title: newHobbyTitle.trim(), 
          description: newHobbyDesc.trim() || undefined,
          link_url: newHobbyLink.trim() || undefined
        }),
      })
      if (!res.ok) throw new Error()
      const data = await res.json()
      setHobbiesList(prev => [...prev, data.item])
      setNewHobbyTitle('')
      setNewHobbyDesc('')
      setNewHobbyLink('')
      toast.success(`Hobby/Talent added!`)
      queryClient.invalidateQueries({ queryKey: ['myProfile'] })
      router.refresh()
    } catch {
      toast.error('Failed to add hobby.')
    } finally {
      setAddingHobby(false)
    }
  }

  const handleRemoveHobby = async (id: string) => {
    setHobbiesList(prev => prev.filter(t => t.id !== id))
    try {
      await fetch(`/api/users/hobbies/${id}`, { method: 'DELETE' })
      toast.success(`Removed.`)
      queryClient.invalidateQueries({ queryKey: ['myProfile'] })
      router.refresh()
    } catch {
      toast.error('Failed to remove.')
      setHobbiesList(prev => [...prev, initialHobbies.find(t => t.id === id)!])
    }
  }

  return (
    <div className="space-y-8">
      {/* TECH STACK */}
      <SectionBlock title="Tech Ecosystem" accentLeft>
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
                <span className="text-[9px] font-bold uppercase tracking-wider opacity-60">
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
            disabled={addingTech || !newTech.trim()}
            className="!rounded-lg !text-sm !px-5 !py-2.5 shrink-0 disabled:opacity-50"
          >
            <Plus className="w-4 h-4 mr-1 inline" />
            Add
          </ShinyButton>
        </div>
      </SectionBlock>

      {/* LANGUAGES */}
      <SectionBlock title="Languages" accentLeft>
        <div className="flex flex-wrap gap-2 mb-6 min-h-[40px]">
          {langs.map((item) => {
            const color = LANG_PROF_COLOR[item.proficiency] || '#6B7280'
            return (
              <span
                key={item.id}
                className="flex items-center gap-2 px-3 py-1.5 rounded-lg border text-sm font-semibold shadow-[inset_1px_1px_3px_rgba(0,0,0,0.4)]"
                style={{ color, borderColor: `${color}30`, backgroundColor: `${color}05` }}
              >
                {item.language}
                <span className="text-[9px] font-bold uppercase tracking-wider opacity-60">
                  {item.proficiency}
                </span>
                <button
                  onClick={() => handleRemoveLang(item.id, item.language)}
                  className="ml-1 text-gray-500 hover:text-white transition-colors"
                >
                  <X className="w-3 h-3" />
                </button>
              </span>
            )
          })}
          {langs.length === 0 && (
            <p className="text-sm text-gray-600">No languages added yet.</p>
          )}
        </div>

        <div className="flex flex-col sm:flex-row gap-3 items-end">
          <div className="flex-1">
            <label className="text-xs font-medium text-gray-500 mb-1.5 block">Language...</label>
            <input
              type="text"
              value={newLang}
              onChange={e => setNewLang(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && handleAddLang()}
              placeholder="e.g. English, Spanish..."
              className="w-full bg-[#1b1b20] border border-white/5 rounded-lg px-4 py-2.5 text-white placeholder:text-gray-600 shadow-[inset_2px_2px_5px_rgba(0,0,0,0.4)] focus:outline-none focus:border-white/20 transition-all"
            />
          </div>
          <div className="w-full sm:w-36">
            <label className="text-xs font-medium text-gray-500 mb-1.5 block">Proficiency</label>
            <select
              value={newLangProficiency}
              onChange={e => setNewLangProficiency(e.target.value)}
              className="w-full bg-[#1b1b20] border border-white/5 rounded-lg px-3 py-2.5 text-white shadow-[inset_2px_2px_5px_rgba(0,0,0,0.4)] focus:outline-none focus:border-white/20 appearance-none transition-all"
            >
              <option value="Native">Native</option>
              <option value="Fluent">Fluent</option>
              <option value="Beginner">Beginner</option>
            </select>
          </div>
          <ShinyButton
            onClick={handleAddLang}
            disabled={addingLang || !newLang.trim()}
            className="!rounded-lg !text-sm !px-5 !py-2.5 shrink-0 disabled:opacity-50"
          >
            <Plus className="w-4 h-4 mr-1 inline" />
            Add
          </ShinyButton>
        </div>
      </SectionBlock>

      {/* HOBBIES & TALENTS */}
      <SectionBlock title="Extra Talents & Hobbies" accentLeft>
        <div className="space-y-3 mb-6">
          {hobbiesList.map((item) => (
            <div key={item.id} className="p-4 bg-white/[0.02] border border-white/5 rounded-xl flex items-start justify-between font-lexend group">
              <div>
                <h4 className="text-sm font-semibold text-gray-200">{item.title}</h4>
                {item.description && (
                  <p className="text-xs text-gray-500 mt-1">{item.description}</p>
                )}
                {item.link_url && (
                  <a href={item.link_url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 text-xs text-purple-400 hover:text-purple-300 mt-2 transition-colors">
                    <LinkIcon className="w-3 h-3" />
                    {item.link_url}
                  </a>
                )}
              </div>
              <button
                onClick={() => handleRemoveHobby(item.id)}
                className="p-1.5 bg-black/40 text-gray-400 rounded-lg opacity-0 group-hover:opacity-100 transition-opacity hover:text-red-400"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
          {hobbiesList.length === 0 && (
            <p className="text-sm text-gray-600">No hobbies or extra talents added yet.</p>
          )}
        </div>

        <div className="space-y-4 p-4 bg-black/20 rounded-xl border border-white/5">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="text-xs font-medium text-gray-500 mb-1.5 block">Title</label>
              <input
                type="text"
                value={newHobbyTitle}
                onChange={e => setNewHobbyTitle(e.target.value)}
                placeholder="e.g. Good Communication Skill, YouTube Channel..."
                className="w-full bg-[#1b1b20] border border-white/5 rounded-lg px-4 py-2.5 text-white placeholder:text-gray-600 shadow-[inset_2px_2px_5px_rgba(0,0,0,0.4)] focus:outline-none focus:border-purple-500/50 transition-all font-lexend text-sm"
              />
            </div>
            <div>
              <label className="text-xs font-medium text-gray-500 mb-1.5 block">Proof Link (Optional)</label>
              <input
                type="url"
                value={newHobbyLink}
                onChange={e => setNewHobbyLink(e.target.value)}
                placeholder="https://..."
                className="w-full bg-[#1b1b20] border border-white/5 rounded-lg px-4 py-2.5 text-white placeholder:text-gray-600 shadow-[inset_2px_2px_5px_rgba(0,0,0,0.4)] focus:outline-none focus:border-purple-500/50 transition-all text-sm"
              />
            </div>
          </div>
          <div>
            <label className="text-xs font-medium text-gray-500 mb-1.5 block">Description (Optional)</label>
            <textarea
              value={newHobbyDesc}
              onChange={e => setNewHobbyDesc(e.target.value)}
              placeholder="Briefly describe this talent..."
              rows={2}
              className="w-full bg-[#1b1b20] border border-white/5 rounded-lg px-4 py-2.5 text-white placeholder:text-gray-600 shadow-[inset_2px_2px_5px_rgba(0,0,0,0.4)] focus:outline-none focus:border-purple-500/50 transition-all text-sm resize-none font-lexend"
            />
          </div>
          <div className="flex justify-end">
            <ShinyButton
              onClick={handleAddHobby}
              disabled={addingHobby || !newHobbyTitle.trim()}
              className="!rounded-lg !text-sm !px-6 !py-2.5 disabled:opacity-50 font-lexend"
            >
              <Plus className="w-4 h-4 mr-1 inline" />
              Add Talent/Hobby
            </ShinyButton>
          </div>
        </div>
      </SectionBlock>
    </div>
  )
}

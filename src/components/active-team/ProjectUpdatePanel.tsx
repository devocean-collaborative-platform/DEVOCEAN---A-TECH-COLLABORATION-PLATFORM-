"use client"

import React, { useState, useEffect } from 'react'
import { motion } from 'framer-motion'
import { Save, FolderKanban, ShieldCheck } from 'lucide-react'
import { ShinyButton } from '@/components/ui/ShinyButton'
import { toast } from 'sonner'
import { useRouter } from 'next/navigation'
import type { Workspace } from '@/types/workspace.types'

interface ProjectUpdatePanelProps {
  workspace: Workspace
  isOwner: boolean
}

export function ProjectUpdatePanel({ workspace, isAuthority }: { workspace: Workspace, isAuthority: boolean }) {
  const router = useRouter()
  const [isSaving, setIsSaving] = useState(false)
  const [formData, setFormData] = useState({
    name: workspace.name,
    description: workspace.description || '',
    tech_domain: workspace.tech_domain,
    project_type: workspace.project_type,
    compensation_terms: workspace.compensation_terms || '',
  })

  // Sync details if updated from server (e.g. after refresh)
  useEffect(() => {
    setFormData({
      name: workspace.name,
      description: workspace.description || '',
      tech_domain: workspace.tech_domain,
      project_type: workspace.project_type,
      compensation_terms: workspace.compensation_terms || '',
    })
  }, [workspace])

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    setFormData(prev => ({ ...prev, [e.target.name]: e.target.value }))
  }

  const handleSave = async () => {
    if (!isAuthority) return
    setIsSaving(true)
    
    try {
      const payload = {
        name: formData.name,
        description: formData.description,
        tech_domain: formData.tech_domain,
        project_type: formData.project_type,
        ...(workspace.terms_locked ? {} : { compensation_terms: formData.compensation_terms }),
      }
      
      const response = await fetch(`/api/workspaces/${workspace.id}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
      })

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}))
        // errorData.message contains field-level detail (e.g. "name: too short | project_type: invalid")
        const detail = errorData.message || errorData.error || 'Failed to update project details'
        throw new Error(detail)
      }

      toast.success('Project details updated successfully')
      router.refresh()
    } catch (err: any) {
      console.error(`[ProjectUpdatePanel] Error saving workspace ${workspace.id}:`, err)
      toast.error(err.message || 'Failed to update project details')
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <div className="flex flex-col h-full bg-[#000000] overflow-y-auto px-8 py-6 custom-scrollbar">
      <div className="max-w-3xl mx-auto w-full">
        <div className="flex items-center gap-3 mb-6">
          <div className="w-10 h-10 rounded-xl bg-brand-purple/10 border border-brand-purple/20 flex items-center justify-center">
            <FolderKanban className="w-5 h-5 text-brand-purple" />
          </div>
          <div>
            <h2 className="font-lexend font-bold text-[24px] text-white leading-tight">Project Settings</h2>
            <p className="font-mona text-[14px] text-[#A0A0A0]">Manage your workspace identity and project details</p>
          </div>
        </div>

        <div className="bg-[#0A0A0A] border border-white/[0.06] rounded-[16px] p-6 space-y-6">
          
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-2">
              <label className="font-mona text-[13px] text-white/70">Workspace Name</label>
              <input 
                name="name"
                value={formData.name}
                onChange={handleChange}
                disabled={!isAuthority}
                className="w-full bg-[#111] border border-white/[0.08] rounded-xl px-4 py-2.5 text-white font-mona text-[14px] focus:outline-none focus:border-brand-purple/50 transition-colors disabled:opacity-50"
              />
            </div>

            <div className="space-y-2">
              <label className="font-mona text-[13px] text-white/70">Tech Domain</label>
              <input 
                name="tech_domain"
                value={formData.tech_domain}
                onChange={handleChange}
                disabled={!isAuthority}
                className="w-full bg-[#111] border border-white/[0.08] rounded-xl px-4 py-2.5 text-white font-mona text-[14px] focus:outline-none focus:border-brand-purple/50 transition-colors disabled:opacity-50"
              />
            </div>
          </div>

          <div className="space-y-2">
             <label className="font-mona text-[13px] text-white/70">Project Type</label>
             <select 
                name="project_type"
                value={formData.project_type}
                onChange={handleChange}
                disabled={!isAuthority}
                className="w-full bg-[#111] border border-white/[0.08] rounded-xl px-4 py-2.5 text-white font-mona text-[14px] focus:outline-none focus:border-brand-purple/50 transition-colors disabled:opacity-50 appearance-none"
             >
                <option value="personal">Personal</option>
                <option value="freelance">Freelance</option>
                <option value="startup_equity">Startup (Equity)</option>
                <option value="open_source">Open Source</option>
                <option value="learning">Learning</option>
                <option value="hackathon">Hackathon</option>
                <option value="client_project">Client Project</option>
                <option value="college">College/Academic</option>
             </select>
          </div>

          <div className="space-y-2">
            <label className="font-mona text-[13px] text-white/70">Description</label>
            <textarea 
              name="description"
              value={formData.description}
              onChange={handleChange}
              disabled={!isAuthority}
              className="w-full bg-[#111] border border-white/[0.08] rounded-xl px-4 py-3 text-white font-mona text-[14px] focus:outline-none focus:border-brand-purple/50 transition-colors resize-none disabled:opacity-50 h-32"
              placeholder="Describe your project's goals, scope, and context..."
            />
          </div>

          {['freelance', 'startup_equity'].includes(formData.project_type) && (
            <div className={`space-y-2 p-4 rounded-xl border ${workspace.terms_locked ? 'bg-[#F59E0B]/5 border-[#F59E0B]/20' : 'bg-[#111] border-white/[0.08]'}`}>
              <div className="flex items-center justify-between mb-1">
                 <label className="font-mona text-[13px] text-[#F59E0B] flex items-center gap-2">
                   <ShieldCheck className="w-4 h-4" />
                   Compensation Terms
                 </label>
                 {workspace.terms_locked && (
                   <span className="font-jetbrains text-[10px] text-[#F59E0B] px-2 py-0.5 rounded bg-[#F59E0B]/10 border border-[#F59E0B]/20">
                     LOCKED — CANNOT EDIT
                   </span>
                 )}
              </div>
              <textarea 
                name="compensation_terms"
                value={formData.compensation_terms}
                onChange={handleChange}
                disabled={!isAuthority || workspace.terms_locked}
                className={`w-full bg-black/40 border border-transparent rounded-lg px-3 py-2 text-white font-mona text-[14px] focus:outline-none focus:border-[#F59E0B]/50 transition-colors resize-none h-20 placeholder-[#F59E0B]/30 ${(workspace.terms_locked || !isAuthority) ? 'opacity-70' : ''}`}
                placeholder="E.g., $5,000 for MVP or 5% equity vested over 4 years..."
              />
            </div>
          )}

          {isAuthority && (
            <div className="pt-4 flex justify-end">
              <ShinyButton 
                onClick={handleSave}
                disabled={isSaving}
                className="w-40"
              >
                {isSaving ? 'Saving...' : (
                  <span className="flex items-center gap-2">
                    <Save className="w-4 h-4" />
                    Save Changes
                  </span>
                )}
              </ShinyButton>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}


'use client'

import React, { useState } from 'react'
import { X, UploadCloud, Rocket, Plus, Trash2, Link as LinkIcon } from 'lucide-react'
import { DOMAINS } from '@/constants/domains'
import { UploadDropzone } from '@/utils/uploadthing'
import { cn } from '@/lib/utils/cn'
import { toast } from 'sonner'

export interface SubmitProjectModalProps {
  isOpen: boolean
  onClose: () => void
  onSuccess: () => void
  userId: string
  editData?: any // Added for edit mode
}

export default function SubmitProjectModal({ isOpen, onClose, onSuccess, userId, editData }: SubmitProjectModalProps) {
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [formData, setFormData] = useState({
    title: '',
    description: '', // Maps to "What it solves"
    detailed_desc: '', // Maps to "Detailed Description"
    what_i_learned: '',
    challenge_note: '', // Maps to "Experience to share"
    tech_domain: DOMAINS[0].id,
    project_type: 'personal',
    github_url: '',
    live_url: '',
    documentation_url: '',
    image_url: '',
  })
  
  const [techStack, setTechStack] = useState<string[]>([])
  const [techInput, setTechInput] = useState('')

  const [resources, setResources] = useState<{link_url: string, message: string}[]>([])

  // Prefill data if editData is provided
  React.useEffect(() => {
    if (isOpen && editData) {
      setFormData({
        title: editData.title || '',
        description: editData.description || '',
        detailed_desc: editData.detailed_desc || '',
        what_i_learned: editData.what_i_learned || '',
        challenge_note: editData.challenge_note || '',
        tech_domain: editData.tech_domain || DOMAINS[0].id,
        project_type: editData.project_type || 'personal',
        github_url: editData.github_url || '',
        live_url: editData.live_url || '',
        documentation_url: editData.documentation_url || '',
        image_url: editData.image_url || '',
      })
      if (editData.project_tech_stack && Array.isArray(editData.project_tech_stack)) {
        setTechStack(editData.project_tech_stack.map((t: any) => t.tech || t))
      }
      if (editData.project_resources && Array.isArray(editData.project_resources)) {
        setResources(editData.project_resources.map((r: any) => ({ link_url: r.link_url, message: r.message || '' })))
      }
    } else if (isOpen) {
      // Reset form on open if no editData
      setFormData({
        title: '',
        description: '',
        detailed_desc: '',
        what_i_learned: '',
        challenge_note: '',
        tech_domain: DOMAINS[0].id,
        project_type: 'personal',
        github_url: '',
        live_url: '',
        documentation_url: '',
        image_url: '',
      })
      setTechStack([])
      setResources([])
    }
  }, [isOpen, editData])

  if (!isOpen) return null

  const handleAddTechAction = () => {
    if (techInput.trim()) {
      if (!techStack.includes(techInput.trim()) && techStack.length < 8) {
        setTechStack([...techStack, techInput.trim()])
        setTechInput('')
      }
    }
  }

  const removeTech = (tech: string) => {
    setTechStack(techStack.filter(t => t !== tech))
  }

  const handleAddResource = () => {
    if (resources.length < 5) {
      setResources([...resources, { link_url: '', message: '' }])
    }
  }

  const handleRemoveResource = (index: number) => {
    setResources(resources.filter((_, i) => i !== index))
  }

  const updateResource = (index: number, field: 'link_url' | 'message', value: string) => {
    const newResources = [...resources]
    newResources[index][field] = value
    setResources(newResources)
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setIsSubmitting(true)

    try {
      const isEditing = !!editData?.id;
      const url = isEditing ? `/api/projects/${editData.id}` : '/api/projects';
      
      const res = await fetch(url, {
        method: isEditing ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...formData,
          creator_id: userId,
          tech_stack: techStack.map(t => ({ tech: t })),
          resources: resources.filter(r => r.link_url.trim() !== '')
        })
      })

      if (res.status === 403) {
        const data = await res.json()
        toast.warning(data.error || 'Your account is restricted from uploading projects.', { duration: 5000 })
        return
      }

      if (res.status === 429) {
        window.dispatchEvent(new CustomEvent('DEVOCEAN-upgrade-trigger', { detail: 'project_limit' }))
        onSuccess() // Close modal
        return
      }

      if (!res.ok) {
        const data = await res.json()
        throw new Error(data.error || `Failed to ${isEditing ? 'update' : 'create'} project`)
      }
      
      toast.success(isEditing ? 'Project updated successfully!' : 'Project verified and published!')
      onSuccess()
    } catch (error: any) {
      console.error(error)
      toast.error(error.message || "Something went wrong uploading your project.")
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div data-lenis-prevent="true" className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-black/80 backdrop-blur-sm overflow-y-auto">
      <div className="relative w-full max-w-[900px] bg-[#0c0c0e] border border-white/5 rounded-[24px] shadow-2xl my-auto animate-in fade-in zoom-in-95 duration-200">
        
        {/* Header */}
        <div className="flex items-center justify-between p-8 pb-4">
          <div>
            <h2 className="text-3xl font-bold text-white tracking-tight">{editData ? 'Edit Project' : 'Share Your Project'}</h2>
            <p className="text-[15px] text-gray-400 mt-1">Showcase your engineering journey to the DEVOCEAN network.</p>
          </div>
          <button 
            onClick={onClose}
            className="w-10 h-10 flex items-center justify-center rounded-full bg-white/5 hover:bg-white/10 text-gray-400 hover:text-white transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-8 pt-4 flex flex-col gap-8">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            
            {/* Left Column */}
            <div className="flex flex-col gap-6">
              {/* Image Upload */}
              <div className="space-y-3">
                <label className="text-xs font-bold text-[#b490ff] tracking-[0.1em] uppercase">Project Image</label>
                <div className={cn(
                  "w-full h-[200px] border-2 border-dashed rounded-xl flex flex-col items-center justify-center p-6 transition-colors",
                  formData.image_url ? "border-green-500/30 bg-green-500/5" : "border-white/10 bg-[#111113] hover:bg-white/5 hover:border-white/20"
                )}>
                  {formData.image_url ? (
                    <div className="flex flex-col items-center">
                      <div className="w-12 h-12 rounded-full bg-green-500/20 text-green-400 flex items-center justify-center mb-2">
                        <UploadCloud className="w-6 h-6" />
                      </div>
                      <span className="text-sm text-green-400 font-medium">Image uploaded</span>
                      <button type="button" onClick={() => setFormData({...formData, image_url: ''})} className="text-xs text-gray-400 hover:text-white mt-2 underline">
                        Replace
                      </button>
                    </div>
                  ) : (
                    <div className="flex flex-col items-center w-full h-full justify-center group pointer-events-auto">
                      <UploadDropzone
                        endpoint="imageUploader"
                        onClientUploadComplete={(res: any) => {
                          if (res && res[0]) {
                            setFormData({...formData, image_url: res[0].url})
                          }
                        }}
                        onUploadError={(error: Error) => {
                          alert(`ERROR! ${error.message}`);
                        }}
                        appearance={{
                          container: "w-full h-full p-0 border-none bg-transparent hover:bg-transparent text-white/70 hover:text-white transition-opacity",
                          label: "text-[#b490ff] hover:text-[#d8b4ff]",
                          button: "bg-[#8B5CF6] hover:bg-[#7C3AED] text-white font-bold text-sm px-6 py-2 rounded-xl mt-4 transition-all shadow-[0_0_15px_rgba(139,92,246,0.3)] cursor-pointer z-10 w-auto",
                          allowedContent: "text-[11px] text-gray-600 mt-2 font-mono uppercase tracking-wider hidden"
                        }}
                        content={{
                          label({ ready, isUploading }: any) {
                            if (isUploading) return "Uploading...";
                            return (
                              <div className="flex flex-col items-center justify-center transition-opacity hover:opacity-80 mt-4 cursor-pointer">
                                <UploadCloud className="w-8 h-8 text-white/50 mb-3 group-hover:text-[#b490ff] transition-colors" />
                                <div className="text-[15px] text-gray-400">
                                  Drop image or <span className="text-[#b490ff] font-medium">browse</span>
                                </div>
                                <div className="text-[11px] text-gray-600 mt-2 font-mono uppercase tracking-wider">WEBP, PNG, JPG (MAX 5MB)</div>
                              </div>
                            )
                          }
                        }}
                      />
                    </div>
                  )}
                </div>
              </div>

              {/* Title */}
              <div className="space-y-3">
                <label className="text-xs font-bold text-[#b490ff] tracking-[0.1em] uppercase">Project Title</label>
                <input 
                  required
                  type="text"
                  placeholder="e.g. DEVOCEAN Core Dashboard"
                  value={formData.title}
                  onChange={e => setFormData({...formData, title: e.target.value})}
                  className="w-full bg-[#111113] border border-white/5 rounded-xl px-4 py-3.5 text-white placeholder:text-gray-600 focus:outline-none focus:border-[#b490ff]/50 transition-colors"
                />
              </div>

              {/* Tech Stack */}
              <div className="space-y-3">
                <label className="text-xs font-bold text-[#b490ff] tracking-[0.1em] uppercase">Tech Stack</label>
                <div className="min-h-[52px] p-2 bg-[#111113] border border-white/5 rounded-xl flex flex-wrap gap-2 items-center focus-within:border-[#b490ff]/50 transition-colors">
                  {techStack.map(tech => (
                    <span key={tech} className="flex items-center gap-1.5 px-3 py-1 rounded-[8px] bg-[#221533] border border-[#b490ff]/20 text-[#e0ccff] text-[13px]">
                      {tech}
                      <button type="button" onClick={() => removeTech(tech)} className="text-[#b490ff]/60 hover:text-[#b490ff]">
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </span>
                  ))}
                  <div className="relative flex-1 min-w-[150px] flex items-center gap-2">
                     <input 
                      type="text"
                      placeholder={techStack.length < 8 ? "Tech name..." : "Max reached"}
                      disabled={techStack.length >= 8}
                      value={techInput}
                      onChange={e => setTechInput(e.target.value)}
                      onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); handleAddTechAction(); } }}
                      className="flex-1 bg-transparent border-none outline-none focus:ring-0 text-white text-sm px-2 py-1 placeholder:text-gray-600 border border-dashed border-white/10 rounded-lg"
                    />
                    <button 
                      type="button"
                      onClick={handleAddTechAction}
                      disabled={techStack.length >= 8 || !techInput.trim()}
                      className="px-3 py-1.5 rounded-lg bg-[#b490ff] text-black text-[11px] font-black uppercase tracking-wider hover:bg-white transition-all disabled:opacity-50 shrink-0"
                    >
                      + Add
                    </button>
                  </div>
                </div>
              </div>
              {/* Project Links */}
              <div className="space-y-4">
                <label className="text-xs font-bold text-[#b490ff] tracking-[0.1em] uppercase flex flex-col sm:flex-row sm:items-baseline gap-1">Project Links <span className="text-gray-500 normal-case tracking-normal font-normal text-[10px] sm:text-xs">Optional (Recommended to fill to build trust)</span></label>
                <div className="flex flex-col gap-3">
                  <input 
                    type="text"
                    placeholder="Live View URL (e.g. https://myapp.com)"
                    value={formData.live_url}
                    onChange={e => setFormData({...formData, live_url: e.target.value})}
                    className="w-full bg-[#111113] border border-white/5 rounded-xl px-4 py-3 text-white placeholder:text-gray-600 focus:outline-none focus:border-[#b490ff]/50 transition-colors text-sm"
                  />
                  <input 
                    type="text"
                    placeholder="Source Code URL (Optional)"
                    value={formData.github_url}
                    onChange={e => setFormData({...formData, github_url: e.target.value})}
                    className="w-full bg-[#111113] border border-white/5 rounded-xl px-4 py-3 text-white placeholder:text-gray-600 focus:outline-none focus:border-[#b490ff]/50 transition-colors text-sm"
                  />
                  <input 
                    type="text"
                    placeholder="Documentation URL (Optional)"
                    value={formData.documentation_url}
                    onChange={e => setFormData({...formData, documentation_url: e.target.value})}
                    className="w-full bg-[#111113] border border-white/5 rounded-xl px-4 py-3 text-white placeholder:text-gray-600 focus:outline-none focus:border-[#b490ff]/50 transition-colors text-sm"
                  />
                </div>
              </div>
              
              {/* Additional Hidden Configs (Domain, Type, URLs logic kept standard for brevity or could be added below if needed) */}
              <div className="grid grid-cols-2 gap-4">
                <select 
                  value={formData.tech_domain}
                  onChange={e => setFormData({...formData, tech_domain: e.target.value})}
                  className="bg-[#111113] border border-white/5 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-[#b490ff]/50 appearance-none text-sm"
                >
                  {DOMAINS.map(d => (
                    <option key={d.id} value={d.id}>{d.name}</option>
                  ))}
                </select>
                <select 
                  value={formData.project_type}
                  onChange={e => setFormData({...formData, project_type: e.target.value})}
                  className="bg-[#111113] border border-white/5 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-[#b490ff]/50 appearance-none text-sm"
                >
                  <option value="personal">Personal</option>
                  <option value="open_source">Open Source</option>
                  <option value="client">Client</option>
                </select>
              </div>

              {/* Relevant Resources Section */}
              <div className="space-y-4 pt-4 border-t border-white/5">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold text-[#b490ff] tracking-[0.1em] uppercase flex flex-col sm:flex-row sm:items-baseline gap-1">Relevant Resources <span className="text-gray-500 normal-case tracking-normal font-normal text-[10px] sm:text-xs">Optional (Recommended to fill to build trust)</span></label>
                  <button 
                    type="button" 
                    onClick={handleAddResource}
                    disabled={resources.length >= 5}
                    className="text-xs flex items-center gap-1.5 text-gray-400 hover:text-white disabled:opacity-50 transition-colors"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add Link</span>
                  </button>
                </div>
                
                {resources.length === 0 && (
                  <div className="text-[13px] text-gray-500 italic bg-[#111113] p-4 rounded-xl border border-white/5 text-center">
                    Share helpful articles, tutorials, or tools related to this project.
                  </div>
                )}

                <div className="flex flex-col gap-3">
                  {resources.map((res, index) => (
                    <div key={index} className="flex flex-col gap-2 p-3 bg-[#111113] border border-white/5 rounded-xl relative group">
                      <button 
                        type="button" 
                        onClick={() => handleRemoveResource(index)}
                        className="absolute right-3 top-3 text-gray-500 hover:text-red-400 transition-colors opacity-0 group-hover:opacity-100"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                      <div className="flex items-center gap-2 pr-8">
                        <LinkIcon className="w-4 h-4 text-gray-500" />
                        <input 
                          type="url"
                          placeholder="https://example.com"
                          value={res.link_url}
                          onChange={e => updateResource(index, 'link_url', e.target.value)}
                          className="w-full bg-transparent border-none focus:outline-none text-white text-sm placeholder:text-gray-600"
                        />
                      </div>
                      <div className="h-[1px] bg-white/5 w-full" />
                      <input 
                        type="text"
                        placeholder="Why is it relevant? (Optional)"
                        value={res.message}
                        onChange={e => updateResource(index, 'message', e.target.value)}
                        className="w-full bg-transparent border-none focus:outline-none text-gray-400 text-[13px] placeholder:text-gray-600 mt-1"
                      />
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Right Column */}
            <div className="flex flex-col gap-6">
              {/* Detailed Description */}
              <div className="space-y-3">
                <label className="text-xs font-bold text-[#b490ff] tracking-[0.1em] uppercase">Detailed Description</label>
                <textarea 
                  required
                  rows={4}
                  placeholder="Tell the story behind your build..."
                  value={formData.detailed_desc}
                  onChange={e => setFormData({...formData, detailed_desc: e.target.value})}
                  className="w-full bg-[#111113] border border-white/5 rounded-xl px-4 py-3.5 text-white placeholder:text-gray-600 focus:outline-none focus:border-[#b490ff]/50 resize-none"
                />
              </div>

              {/* What It Solves */}
              <div className="space-y-3">
                <label className="text-xs font-bold text-[#b490ff] tracking-[0.1em] uppercase">What it solves</label>
                <textarea 
                  required
                  rows={3}
                  placeholder="The problem statement..."
                  value={formData.description}
                  onChange={e => setFormData({...formData, description: e.target.value})}
                  className="w-full bg-[#111113] border border-white/5 rounded-xl px-4 py-3.5 text-white placeholder:text-gray-600 focus:outline-none focus:border-[#b490ff]/50 resize-none"
                />
              </div>

              {/* What I Learned */}
              <div className="space-y-3">
                <label className="text-xs font-bold text-[#b490ff] tracking-[0.1em] uppercase flex flex-col sm:flex-row sm:items-baseline gap-1">What I learned <span className="text-gray-500 normal-case tracking-normal font-normal text-[10px] sm:text-xs">Optional (Recommended to fill to build trust)</span></label>
                <textarea 
                  rows={3}
                  placeholder="Growth and breakthroughs..."
                  value={formData.what_i_learned}
                  onChange={e => setFormData({...formData, what_i_learned: e.target.value})}
                  className="w-full bg-[#111113] border border-white/5 rounded-xl px-4 py-3.5 text-white placeholder:text-gray-600 focus:outline-none focus:border-[#b490ff]/50 resize-none"
                />
              </div>
            </div>
          </div>

          {/* Experience to Share (Full width bottom) */}
          <div className="space-y-3">
            <label className="text-xs font-bold text-[#b490ff] tracking-[0.1em] uppercase flex flex-col sm:flex-row sm:items-baseline gap-1">Experience to share <span className="text-gray-500 normal-case tracking-normal font-normal text-[10px] sm:text-xs">Optional (Recommended to fill to build trust)</span></label>
            <textarea 
              rows={3}
              placeholder="Advice for others attempting a similar project..."
              value={formData.challenge_note}
              onChange={e => setFormData({...formData, challenge_note: e.target.value})}
              className="w-full bg-[#111113] border border-white/5 rounded-xl px-4 py-3.5 text-white placeholder:text-gray-600 focus:outline-none focus:border-[#b490ff]/50 resize-none"
            />
          </div>

          <div className="pt-2 flex items-center justify-end gap-4">
            <button 
              type="button" 
              onClick={onClose}
              className="px-5 py-3 text-[15px] font-medium text-gray-400 hover:text-white transition-colors"
            >
              Cancel
            </button>
            <button 
              type="submit"
              disabled={isSubmitting || !formData.image_url || formData.title.trim() === '' || techStack.length === 0}
              className="px-8 py-3.5 rounded-xl font-bold text-white bg-[#8B5CF6] hover:bg-[#7C3AED] disabled:opacity-50 disabled:cursor-not-allowed transition-all shadow-[0_0_20px_rgba(139,92,246,0.4)] flex items-center gap-2"
            >
              {isSubmitting ? (editData ? 'SAVING...' : 'PUBLISHING...') : (editData ? 'SAVE CHANGES' : 'PUBLISH PROJECT')}
              {!isSubmitting && <Rocket className="w-4 h-4 ml-1" />}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}


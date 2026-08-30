'use client'

import React, { useState, useRef } from 'react'
import { Modal } from '@/components/ui/Modal'
import { useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { ImageIcon, Link as LinkIcon, AlertCircle, X, Hash, Loader2 } from 'lucide-react'
import { useUser } from '@clerk/nextjs'
import { UploadButton } from '@/utils/uploadthing'
import { useRouter } from 'next/navigation'

interface CreateOpinionModalProps {
  isOpen: boolean
  onClose: () => void
  profile?: any
}

const COMMON_TAGS = ['react', 'nextjs', 'webdev', 'ai', 'typescript', 'design', 'startup', 'frontend', 'backend', 'ux']

const CATEGORIES = [
  "Tech",
  "Project Learnings",
  "Growth Journey",
  "Opinions & Discussions",
  "Career & Guidance",
  "Startup & Business",
  "Collaboration Requests",
  "Resources & Tools",
  "Open Source",
  "Achievements",
  "Problem Solving",
  "Industry News"
]

export function CreateOpinionModal({ isOpen, onClose, profile }: CreateOpinionModalProps) {
  const { user } = useUser()
  const queryClient = useQueryClient()
  const router = useRouter()

  const avatarUrl = profile?.avatar_url || user?.imageUrl || "https://www.gravatar.com/avatar/?d=mp"
  const fullName = profile?.full_name || user?.fullName || 'Anonymous'
  const username = profile?.username || (user?.fullName || 'anonymous').toLowerCase().replace(/\s/g, '')
  const profession = profile?.primary_profession || 'DEVOCEAN MEMBER'
  
  const [title, setTitle] = useState('')
  const [body, setBody] = useState('')
  const [category, setCategory] = useState<string>('')
  
  // Dev Signals
  const [signalType, setSignalType] = useState<'general' | 'blocker' | 'experiment' | 'co-builder' | 'progress' | 'build-log'>('general')
  const [techRequirements, setTechRequirements] = useState<string[]>([])
  const [techInput, setTechInput] = useState('')
  
  // Image handling
  const [images, setImages] = useState<string[]>([])
  const [isUploading, setIsUploading] = useState(false)
  const [showImageUpload, setShowImageUpload] = useState(false)
  
  // Link handling
  const [links, setLinks] = useState<{url: string, title?: string, image?: string}[]>([])
  const [linkInput, setLinkInput] = useState('')
  const [isFetchingOg, setIsFetchingOg] = useState(false)
  const [showLinkAdder, setShowLinkAdder] = useState(false)
  
  // Hashtag handling
  const [hashtags, setHashtags] = useState<string[]>([])
  const [tagInput, setTagInput] = useState('')
  const [showTagAutocomplete, setShowTagAutocomplete] = useState(false)
  
  const [isSubmitting, setIsSubmitting] = useState(false)

  // Remove Image
  const handleRemoveImage = (idx: number) => {
    setImages(prev => prev.filter((_, i) => i !== idx))
  }

  // Fetch OG Data
  const handleAddLink = async (e?: React.FormEvent) => {
    if (e) e.preventDefault()
    if (!linkInput.trim()) return
    
    let url = linkInput.trim()
    if (!/^https?:\/\//i.test(url)) {
      url = `https://${url}`
    }

    if (links.length >= 3) {
      toast.error('Maximum 3 links allowed')
      return
    }

    if (links.some(l => l.url === url)) {
      toast.error('Link already added')
      return
    }

    setIsFetchingOg(true)
    try {
      const res = await fetch(`/api/og?url=${encodeURIComponent(url)}`)
      const data = await res.json()
      
      if (!res.ok) throw new Error(data.error || 'Failed to fetch link metadata')
      
      setLinks(prev => [...prev, { url, title: data.title, image: data.image }])
      setLinkInput('')
      setShowLinkAdder(false)
    } catch (error: any) {
      console.error(error)
      // Add anyway without meta if it fails
      setLinks(prev => [...prev, { url }])
      setLinkInput('')
      setShowLinkAdder(false)
      toast.error('Could not fetch rich preview, but link was added.')
    } finally {
      setIsFetchingOg(false)
    }
  }

  const handleRemoveLink = (idx: number) => {
    setLinks(prev => prev.filter((_, i) => i !== idx))
  }

  // Hashtag logic
  const handleTagKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault()
      addHashtag(tagInput)
    }
  }

  const addHashtag = (tag: string) => {
    const cleaned = tag.replace(/[^a-zA-Z0-9]/g, '').toLowerCase()
    if (!cleaned) return
    if (hashtags.length >= 8) {
      toast.error('Maximum 8 hashtags allowed')
      return
    }
    if (hashtags.includes(cleaned)) {
      setTagInput('')
      return
    }
    setHashtags(prev => [...prev, cleaned])
    setTagInput('')
    setShowTagAutocomplete(false)
  }

  const handleRemoveHashtag = (tagToRemove: string) => {
    setHashtags(prev => prev.filter(t => t !== tagToRemove))
  }

  const filteredTags = COMMON_TAGS.filter(t => t.includes(tagInput.toLowerCase()) && !hashtags.includes(t))

  // Tech logic
  const handleTechKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' || e.key === ',') {
      e.preventDefault()
      addTech(techInput)
    }
  }

  const addTech = (tech: string) => {
    const cleaned = tech.trim()
    if (!cleaned) return
    if (techRequirements.length >= 5) {
      toast.error('Maximum 5 tech requirements allowed')
      return
    }
    if (!techRequirements.includes(cleaned)) {
      setTechRequirements(prev => [...prev, cleaned])
    }
    setTechInput('')
  }
  
  const removeTech = (techToRemove: string) => {
    setTechRequirements(prev => prev.filter(t => t !== techToRemove))
  }

  // Submit
  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    
    const trimmedBody = body.trim()
    if (trimmedBody.length < 20 || trimmedBody.length > 3000) {
      toast.error('Post must be between 20 and 3000 characters.')
      return
    }
    
    if (!category) {
      toast.error('Please select a category.')
      return
    }
    
    setIsSubmitting(true)
    try {
      const res = await fetch('/api/opinions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          title: title.trim(),
          body: trimmedBody,
          category,
          hashtags,
          link_urls: links.map(l => l.url),
          image_urls: images,
          signal_type: signalType,
          tech_requirements: signalType === 'co-builder' ? techRequirements : null
        })
      })

      // ── Moderation gate — not an error, just a platform restriction ──
      if (res.status === 403) {
        const data = await res.json()
        if (data.error === 'GO TO PROFILE AND FILL INFO FIRST') {
          toast.warning('Please go to your profile and set up your role first!', { duration: 5000 })
        } else {
          toast.warning(data.error || 'Your account is restricted from sharing posts.', { duration: 5000 })
        }
        return
      }

      if (!res.ok) {
        const errData = await res.json()
        throw new Error(errData.error || 'Failed to share post.')
      }

      toast.success('Post published to Build Feed!')
      
      // Reset form
      setTitle('')
      setBody('')
      setCategory('')
      setSignalType('general')
      setTechRequirements([])
      setImages([])
      setLinks([])
      setHashtags([])
      
      // Invalidate the 'opinions' feed cache
      queryClient.invalidateQueries({ queryKey: ['opinions'] })
      
      // Refresh server-side data so it appears on the profile page
      router.refresh()
      
      onClose()
    } catch (error: any) {
      console.error(error)
      toast.error(error.message || 'Failed to share post. Please try again.')
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Share to Build Feed" width="lg">
      <form onSubmit={handleSubmit} className="flex flex-col gap-5">
        
        {/* User Info Row */}
        <div className="flex items-center gap-4 border-b border-white/10 pb-5">
          <div className="relative p-[1.5px] rounded-full bg-gradient-to-tr from-purple-500 via-blue-500 to-emerald-500">
            <img 
              src={avatarUrl} 
              alt="Your avatar" 
              className="w-12 h-12 rounded-full border-2 border-black object-cover"
            />
          </div>
          <div className="flex flex-col">
            <div className="flex items-center gap-2">
              <span className="text-white font-mona font-bold text-base tracking-wide">{fullName}</span>
              <span className="px-2 py-0.5 bg-purple-500/10 text-purple-400 text-[9px] font-black tracking-widest rounded border border-purple-500/20 uppercase">
                {profile?.current_status || 'ACTIVE'}
              </span>
            </div>
            <span className="text-white/40 font-mono text-[11px] font-medium">
              @{username} • {profession}
            </span>
          </div>
        </div>

        {/* Signal Type Selection */}
        <div className="flex flex-col gap-3">
          <label className="text-[10px] font-mona font-bold text-white/40 tracking-widest uppercase">Post Type *</label>
          <div className="flex flex-wrap gap-2">
            {[
              { id: 'general', label: 'General' },
              { id: 'blocker', label: 'Blocker' },
              { id: 'experiment', label: 'Experiment' },
              { id: 'co-builder', label: 'Looking for Co-builder' },
              { id: 'progress', label: 'Progress Drop' },
              { id: 'build-log', label: 'Build Log' }
            ].map(type => (
              <button
                type="button"
                key={type.id}
                onClick={() => setSignalType(type.id as any)}
                className={`px-3 py-1.5 rounded-full text-xs font-mona transition-colors border ${
                  signalType === type.id
                    ? 'bg-blue-500/20 border-blue-500/40 text-blue-300 font-semibold'
                    : 'bg-white/5 border-white/10 text-white/50 hover:bg-white/10 hover:text-white/80'
                }`}
              >
                {type.label}
              </button>
            ))}
          </div>
        </div>

        {/* Tech Requirements (only if co-builder) */}
        {signalType === 'co-builder' && (
          <div className="flex flex-col gap-2 p-3 rounded-lg border border-blue-500/20 bg-blue-500/5">
            <label className="text-[10px] font-mona font-bold text-blue-400/80 tracking-widest uppercase">Tech Stack Required</label>
            <div className="flex flex-wrap gap-2 mb-1">
              {techRequirements.map(tech => (
                <span key={tech} className="inline-flex items-center gap-1 px-2.5 py-1 bg-blue-500/20 text-blue-300 text-xs rounded border border-blue-500/30">
                  {tech}
                  <button type="button" onClick={() => removeTech(tech)} className="hover:text-white"><X className="w-3 h-3" /></button>
                </span>
              ))}
            </div>
            <input 
              type="text"
              value={techInput}
              onChange={(e) => setTechInput(e.target.value)}
              onKeyDown={handleTechKeyDown}
              placeholder="e.g. Next.js, Postgres (Press Enter to add)"
              className="bg-transparent border-b border-blue-500/30 text-sm text-white focus:outline-none focus:border-blue-500 pb-1 w-full placeholder-white/30"
              disabled={techRequirements.length >= 5}
            />
          </div>
        )}

        {/* Category Selection */}
        <div className="flex flex-col gap-3">
          <label className="text-[10px] font-mona font-bold text-white/40 tracking-widest uppercase">Select Topic *</label>
          <div className="flex flex-wrap gap-2">
            {CATEGORIES.map(cat => (
              <button
                type="button"
                key={cat}
                onClick={() => setCategory(cat)}
                className={`px-3 py-1.5 rounded-full text-xs font-mona transition-colors border ${
                  category === cat
                    ? 'bg-purple-500/10 border-purple-500/30 text-purple-300 font-semibold'
                    : 'bg-white/5 border-white/10 text-white/50 hover:bg-white/10 hover:text-white/80'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        {/* Title Input */}
        <div className="flex flex-col gap-2 mt-2">
          <label className="text-[10px] font-mona font-bold text-white/40 tracking-widest uppercase">Post Title (Optional)</label>
          <input 
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="A compelling hook for your thought..."
            className="w-full bg-transparent text-white placeholder-white/30 text-lg font-mona font-medium pb-2 focus:outline-none focus:border-purple-500/50 transition-colors"
          />
        </div>

        {/* Body Textarea */}
        <div className="flex flex-col gap-2 relative">
          <label className="text-[10px] font-mona font-bold text-white/40 tracking-widest uppercase">Your Post</label>
          <textarea 
            value={body}
            onChange={(e) => setBody(e.target.value)}
            placeholder="Share your blockers, progress, or team requests..."
            className="w-full bg-white/5 rounded-xl border border-white/10 p-4 text-white/90 placeholder-white/30 text-sm font-mona resize-none focus:outline-none focus:border-white/20 min-h-[140px]"
          />
          <div className={`absolute bottom-3 right-4 text-[11px] font-mono font-bold tracking-wider ${body.length < 20 || body.length > 3000 ? 'text-red-400' : 'text-white/30'}`}>
            {body.length} / 3000
          </div>
        </div>

        {/* Dynamic Previews */}
        <div className="flex flex-col gap-3">
          {/* Images Grid */}
          {images.length > 0 && (
            <div className={`grid gap-2 ${images.length === 1 ? 'grid-cols-1' : 'grid-cols-2'}`}>
              {images.map((img, idx) => (
                <div key={idx} className="relative group rounded-xl overflow-hidden border border-white/10 aspect-video bg-white/5">
                  <img src={img} alt={`Upload ${idx}`} className="w-full h-full object-cover" />
                  <button 
                    type="button"
                    onClick={() => handleRemoveImage(idx)}
                    className="absolute top-2 right-2 p-1.5 bg-black/60 rounded-full text-white opacity-0 group-hover:opacity-100 transition-opacity hover:bg-black"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          )}

          {/* Links List */}
          {links.length > 0 && (
            <div className="flex flex-col gap-2">
              {links.map((link, idx) => (
                <div key={idx} className="flex items-center gap-3 p-3 rounded-xl border border-white/10 bg-white/5">
                  {link.image ? (
                    <div className="w-12 h-12 relative rounded overflow-hidden shrink-0 bg-white/10">
                      <img src={link.image} alt={link.title || 'Link'} className="w-full h-full object-cover" />
                    </div>
                  ) : (
                    <div className="w-12 h-12 rounded bg-white/10 flex items-center justify-center shrink-0">
                      <LinkIcon className="w-5 h-5 text-white/50" />
                    </div>
                  )}
                  <div className="flex-1 min-w-0">
                    <p className="text-white/90 font-medium text-sm truncate">{link.title || link.url}</p>
                    <p className="text-white/50 text-xs truncate">{link.url}</p>
                  </div>
                  <button 
                    type="button"
                    onClick={() => handleRemoveLink(idx)}
                    className="p-2 text-white/50 hover:text-white hover:bg-white/10 rounded-full transition-colors"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          )}

          {/* Hashtags Inline */}
          {hashtags.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {hashtags.map(tag => (
                <span key={tag} className="inline-flex items-center gap-1.5 px-3 py-1 bg-purple-500/10 text-purple-300 text-sm border border-purple-500/20 rounded-full">
                  #{tag}
                  <button 
                    type="button" 
                    onClick={() => handleRemoveHashtag(tag)}
                    className="hover:text-purple-100"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </span>
              ))}
            </div>
          )}
        </div>

        {/* Action Drawers */}
        <div className="flex flex-col gap-2">
          {/* Add Image Drawer */}
          {showImageUpload && images.length < 4 && (
            <div className="p-4 rounded-xl border border-white/10 bg-white/5 flex flex-col items-center justify-center gap-3">
              <UploadButton 
                endpoint="opinionImageUploader"
                onUploadBegin={() => setIsUploading(true)}
                onClientUploadComplete={(res: any) => {
                  setIsUploading(false)
                  if (res && res.length > 0) {
                    const newImages = res.map((r: any) => r.url)
                    setImages(prev => [...prev, ...newImages].slice(0, 4)) // max 4
                  }
                  setShowImageUpload(false)
                }}
                onUploadError={(error: Error) => {
                  setIsUploading(false)
                  toast.error(`Upload failed: ${error.message}`)
                  setShowImageUpload(false)
                }}
                appearance={{
                  button: "bg-purple-600 hover:bg-purple-500 text-white px-4 py-2 rounded-lg text-sm font-medium",
                  allowedContent: "text-white/40 text-xs mt-2"
                }}
              />
              <button 
                type="button"
                onClick={() => setShowImageUpload(false)}
                className="text-white/50 text-sm hover:text-white"
              >
                Cancel
              </button>
            </div>
          )}

          {/* Add Link Drawer */}
          {showLinkAdder && links.length < 3 && (
            <div className="flex items-center gap-2">
              <input 
                type="url"
                value={linkInput}
                onChange={(e) => setLinkInput(e.target.value)}
                placeholder="https://example.com"
                className="flex-1 bg-white/5 border border-white/10 rounded-lg px-4 py-2 text-sm text-white focus:outline-none focus:border-purple-500/50"
                autoFocus
              />
              <button 
                type="button"
                onClick={handleAddLink}
                disabled={isFetchingOg || !linkInput.trim()}
                className="px-4 py-2 bg-white/10 hover:bg-white/20 text-white rounded-lg text-sm font-medium disabled:opacity-50 transition-colors flex items-center gap-2"
              >
                {isFetchingOg ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Add'}
              </button>
              <button 
                type="button"
                onClick={() => setShowLinkAdder(false)}
                className="p-2 text-white/50 hover:text-white hover:bg-white/10 rounded-lg transition-colors"
                >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          {/* Add Hashtag Input */}
          <div className="relative">
            <div className="flex items-center gap-2 text-white/50 focus-within:text-purple-400">
              <Hash className="w-4 h-4" />
              <input 
                type="text"
                value={tagInput}
                onChange={(e) => {
                  setTagInput(e.target.value)
                  setShowTagAutocomplete(true)
                }}
                onKeyDown={handleTagKeyDown}
                placeholder={hashtags.length < 8 ? "Add hashtag (press Space to add)" : "Maximum 8 tags added"}
                disabled={hashtags.length >= 8}
                className="bg-transparent border-none focus:outline-none text-sm text-white/90 placeholder-white/30 flex-1 disabled:opacity-50"
              />
            </div>
            
            {/* Autocomplete Dropdown */}
            {showTagAutocomplete && tagInput.trim() && filteredTags.length > 0 && (
              <div className="absolute top-full left-0 mt-2 w-48 max-h-40 overflow-y-auto bg-slate-900 border border-white/10 rounded-lg shadow-xl z-10 flex flex-col py-1">
                {filteredTags.map(tag => (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => addHashtag(tag)}
                    className="flex justify-between items-center px-4 py-2 text-sm text-white/70 hover:bg-white/5 hover:text-white transition-colors text-left"
                  >
                    <span>#{tag}</span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Toolbar & Submit Footer */}
        <div className="flex items-center justify-between pt-4 border-t border-white/10 mt-2">
          <div className="flex items-center gap-1">
            <button 
              type="button" 
              onClick={() => {
                setShowImageUpload(true)
                setShowLinkAdder(false)
              }}
              disabled={images.length >= 4}
              className="p-2.5 rounded-full flex items-center justify-center text-white/50 hover:text-purple-400 hover:bg-purple-500/10 transition-colors disabled:opacity-30 tooltip-trigger group relative"
            >
              <ImageIcon className="w-5 h-5" />
              <span className="absolute -top-8 left-1/2 -translate-x-1/2 bg-black/90 text-white text-xs px-2 py-1 rounded opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap pointer-events-none">
                {images.length >= 4 ? 'Max 4 images' : 'Add image'}
              </span>
            </button>
            <button 
              type="button" 
              onClick={() => {
                setShowLinkAdder(true)
                setShowImageUpload(false)
              }}
              disabled={links.length >= 3}
              className="p-2.5 rounded-full flex items-center justify-center text-white/50 hover:text-emerald-400 hover:bg-emerald-500/10 transition-colors disabled:opacity-30 tooltip-trigger group relative"
            >
              <LinkIcon className="w-5 h-5" />
              <span className="absolute -top-8 left-1/2 -translate-x-1/2 bg-black/90 text-white text-xs px-2 py-1 rounded opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap pointer-events-none">
                {links.length >= 3 ? 'Max 3 links' : 'Add link'}
              </span>
            </button>
          </div>
          
          <div className="flex items-center gap-4">
            
            <button 
              type="submit"
              disabled={isSubmitting || isUploading || isFetchingOg || body.trim().length < 20 || body.length > 3000 || !category}
              className="px-6 py-2.5 bg-white text-black hover:bg-gray-200 font-semibold rounded-full disabled:opacity-50 disabled:cursor-not-allowed transition-all flex items-center gap-2"
            >
              {isSubmitting ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Share Post'}
            </button>
          </div>
        </div>
      </form>
    </Modal>
  )
}


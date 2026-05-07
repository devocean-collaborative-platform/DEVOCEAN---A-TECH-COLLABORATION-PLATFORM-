"use client"

import React, { useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { FileText, Plus, X, UploadCloud, CheckCircle2, Lock } from 'lucide-react'
import { toast } from 'sonner'
import { ShinyButton } from '@/components/ui/ShinyButton'
import type { LegalDocument } from '@/types/message.types'

interface LegalDocumentsPanelProps {
  workspaceId: string
  currentUserRole: string
  legalDocuments: LegalDocument[]
  termsLocked?: boolean
  members: Array<{ user: { id: string, full_name: string } }>
}

export function LegalDocumentsPanel({
  workspaceId,
  currentUserRole,
  legalDocuments,
  termsLocked = false,
  members
}: LegalDocumentsPanelProps) {
  const isAuthority = currentUserRole === 'owner' || currentUserRole === 'admin'
  
  const [isUploadModalOpen, setIsUploadModalOpen] = useState(false)
  const [markedFinalId, setMarkedFinalId] = useState<string | null>(null)
  const [confirmFinalText, setConfirmFinalText] = useState('')

  // Upload Form State
  const [docName, setDocName] = useState('')
  const [docType, setDocType] = useState<LegalDocument['document_type']>('other')
  const [docDesc, setDocDesc] = useState('')
  const [isUploading, setIsUploading] = useState(false)

  const [selectedFile, setSelectedFile] = useState<File | null>(null)

  // Handlers
  const handleUploadSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!docName || !selectedFile) return
    setIsUploading(true)
    
    const toastId = toast.loading(`Uploading ${selectedFile.name}...`)
    
    try {
      // 1. Upload to CDN via existing attachment endpoint
      const formData = new FormData()
      formData.append('workspace_id', workspaceId)
      formData.append('file', selectedFile)

      const uploadRes = await fetch('/api/upload/message-attachment', {
        method: 'POST',
        body: formData,
      })

      if (!uploadRes.ok) {
        const err = await uploadRes.json()
        throw new Error(err.message || 'CDN upload failed')
      }

      const { attachment_url } = await uploadRes.json()

      // 2. Persist to legal_documents table
      const response = await fetch(`/api/workspaces/${workspaceId}/legal`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          workspace_id: workspaceId,
          document_name: docName,
          document_url: attachment_url,
          document_type: docType,
          description: docDesc || undefined
        }),
      })

      if (!response.ok) {
        const err = await response.json()
        throw new Error(err.message || 'Failed to save document info')
      }

      toast.success(`${docName} uploaded successfully.`, { id: toastId })
      
      setIsUploadModalOpen(false)
      setDocName('')
      setDocDesc('')
      setDocType('other')
      setSelectedFile(null)
    } catch (err: unknown) {
      console.error(err)
      const message = err instanceof Error ? err.message : 'Failed to upload document.'
      toast.error(message, { id: toastId })
    } finally {
      setIsUploading(false)
    }
  }

  const handleMarkFinal = async (docId: string) => {
    if (confirmFinalText !== 'FINAL') return
    
    const toastId = toast.loading('Finalizing document...')
    try {
      const response = await fetch(`/api/workspaces/${workspaceId}/legal`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ document_id: docId }),
      })

      if (!response.ok) {
        const err = await response.json()
        throw new Error(err.message || 'Failed to finalize document')
      }

      toast.success('Document finalized. It is now permanent.', { id: toastId })
      setMarkedFinalId(null)
      setConfirmFinalText('')
    } catch (err: unknown) {
      console.error(err)
      const message = err instanceof Error ? err.message : 'Failed to finalize document.'
      toast.error(message, { id: toastId })
    }
  }

  const getDocIcon = (type: LegalDocument['document_type']) => {
    switch(type) {
      case 'nda': return '📄'
      case 'equity_agreement': return '🤝'
      case 'freelance_contract': return '💼'
      case 'ip_assignment': return '⚖️'
      case 'revenue_share': return '💰'
      default: return '📋'
    }
  }

  const getDocColor = (type: LegalDocument['document_type']) => {
    switch(type) {
      case 'nda': return 'text-purple-400'
      case 'equity_agreement': return 'text-blue-400'
      case 'freelance_contract': return 'text-amber-400'
      case 'ip_assignment': return 'text-rose-400'
      case 'revenue_share': return 'text-emerald-400'
      default: return 'text-gray-400'
    }
  }

  const getDocTypeName = (type: LegalDocument['document_type']) => {
    return type.replace(/_/g, ' ')
  }

  const getUploaderName = (userId: string) => {
    const member = members.find(m => m.user.id === userId)
    return member?.user.full_name || 'Unknown'
  }

  return (
    <div className="flex flex-col h-full bg-[#000000] overflow-y-auto custom-scrollbar p-6">
      
      <div className="max-w-4xl mx-auto w-full relative">
        {/* HEADER */}
        <div className="flex items-center justify-between mb-8">
           <div>
             <h2 className="font-jetbrains text-[10px] md:text-[11px] text-[#555555] uppercase tracking-wider mb-1 md:mb-2">Legal Documents</h2>
             <p className="font-mona text-[12px] md:text-[14px] text-[#A0A0A0]">Secure, binding contracts shared across the team.</p>
           </div>
           {isAuthority && (
             <ShinyButton 
               onClick={() => setIsUploadModalOpen(true)}
               className="h-8 md:h-9 px-3 md:px-4 text-[11px] md:text-[13px] bg-[#7B2FFF] text-white hover:bg-[#6A25E8]"
             >
               <Plus className="w-3.5 h-3.5 md:w-4 md:h-4 mr-1 md:mr-1.5" />
               Upload Document
             </ShinyButton>
           )}
        </div>

        {/* LIST */}
        <div className="space-y-4 mb-8">
          {legalDocuments.map(doc => (
            <div 
              key={doc.id}
              className="bg-white/[0.04] border border-white/[0.08] rounded-[8px] p-4 flex flex-col md:flex-row md:items-center justify-between gap-4 transition-colors hover:bg-white/[0.06]"
            >
              <div className="flex items-start gap-4">
                <div className="w-12 h-12 rounded-lg bg-black/40 border border-white/5 flex items-center justify-center text-2xl shrink-0">
                  {getDocIcon(doc.document_type)}
                </div>
                
                <div>
                  <div className="flex flex-wrap items-center gap-2 md:gap-3 mb-1">
                    <h3 className="font-mona font-medium text-[13px] md:text-[15px] text-white">
                      {doc.document_name}
                    </h3>
                    <span className={`font-jetbrains text-[9px] md:text-[10px] uppercase px-1.5 md:py-0.5 rounded bg-white/5 border border-white/10 ${getDocColor(doc.document_type)}`}>
                      {getDocTypeName(doc.document_type)}
                    </span>
                  </div>
                  <p className="font-mona text-[11px] md:text-[12px] text-[#555555]">
                    Uploaded by {getUploaderName(doc.uploaded_by)} · {new Date(doc.created_at).toLocaleDateString()}
                  </p>
                  {doc.description && (
                    <p className="font-mona text-[12px] md:text-[13px] text-white/50 mt-1 md:mt-2 max-w-lg">
                      {doc.description}
                    </p>
                  )}

                  {/* Badges */}
                  <div className="flex items-center gap-3 mt-3">
                    {doc.is_final && (
                      <div className="flex items-center gap-1.5 px-2 py-0.5 md:py-1 rounded bg-[#22C55E]/10 border border-[#22C55E]/20">
                        <CheckCircle2 className="w-3 h-3 text-[#22C55E]" />
                        <span className="font-jetbrains text-[9px] md:text-[10px] text-[#22C55E]">FINAL · Permanent</span>
                      </div>
                    )}
                    {termsLocked && (
                      <div className="flex items-center gap-1.5 px-2 py-0.5 md:py-1 rounded bg-[#F59E0B]/10 border border-[#F59E0B]/20">
                        <Lock className="w-3 h-3 text-[#F59E0B]" />
                        <span className="font-jetbrains text-[9px] md:text-[10px] text-[#F59E0B]">LOCKED</span>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Actions */}
              <div className="flex flex-col gap-2 shrink-0 md:items-end">
                 <ShinyButton 
                    variant="ghost" 
                    className="h-7 md:h-8 text-[11px] md:text-[12px] border border-white/10 text-white/80"
                    onClick={() => window.open(doc.document_url, '_blank')}
                 >
                   View ↗
                 </ShinyButton>
                 
                 {isAuthority && !doc.is_final && (
                   markedFinalId === doc.id ? (
                     <div className="flex items-center gap-2 mt-1">
                       <input 
                         type="text" 
                         value={confirmFinalText}
                         onChange={(e) => setConfirmFinalText(e.target.value)}
                         placeholder="Type FINAL"
                         className="h-8 w-24 bg-black/50 border border-brand-cyan/40 rounded px-2 font-jetbrains text-[11px] text-white placeholder-white/30 focus:outline-none focus:border-brand-cyan"
                       />
                       <button
                         onClick={() => handleMarkFinal(doc.id)}
                         disabled={confirmFinalText !== 'FINAL'}
                         className="h-8 px-3 text-[11px] rounded bg-brand-cyan text-black font-medium disabled:opacity-50 disabled:cursor-not-allowed"
                       >
                         Confirm
                       </button>
                       <button onClick={() => { setMarkedFinalId(null); setConfirmFinalText('') }} className="p-1.5 text-white/40 hover:text-white">
                         <X className="w-4 h-4" />
                       </button>
                     </div>
                   ) : (
                     <ShinyButton 
                       onClick={() => setMarkedFinalId(doc.id)}
                       className="h-8 text-[12px] bg-[#00D4FF]/10 text-[#00D4FF] border border-[#00D4FF]/30 hover:bg-[#00D4FF]/20 mt-1"
                     >
                       Mark as Final
                     </ShinyButton>
                   )
                 )}
              </div>
            </div>
          ))}

          {legalDocuments.length === 0 && (
            <div className="text-center py-16 bg-white/[0.02] border border-white/[0.04] rounded-xl border-dashed">
              <FileText className="w-12 h-12 text-[#333] mx-auto mb-4" />
              <p className="font-lexend text-white/50 text-[15px] mb-1">No legal documents yet</p>
              <p className="font-mona text-[#555] text-[13px]">
                {isAuthority ? 'Upload NDAs, equity agreements, or contracts here.' : 'The owner has not uploaded any documents yet.'}
              </p>
            </div>
          )}
        </div>

        {/* IMPORTANT NOTE */}
        <div className="flex items-start gap-3 p-4 bg-[#7B2FFF]/[0.05] border border-[#7B2FFF]/20 rounded-xl">
           <FileText className="w-5 h-5 text-[#7B2FFF]/60 mt-0.5 shrink-0" />
           <p className="font-mona text-[12px] text-[#A0A0A0] italic leading-relaxed">
             Documents uploaded here are shared with all workspace members. Legal documents are binding — consult a legal professional before concluding any agreements. DEVOCEAN does not provide legal advice.
           </p>
        </div>
      </div>

      {/* UPLOAD MODAL */}
      <AnimatePresence>
        {isUploadModalOpen && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
          >
            <motion.div 
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="bg-[#0D0D0D] border border-white/[0.08] rounded-2xl p-6 w-full max-w-lg shadow-2xl relative"
            >
              <button 
                onClick={() => setIsUploadModalOpen(false)}
                className="absolute top-4 right-4 text-white/40 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>

              <h2 className="font-lexend font-bold text-lg text-white mb-1">Upload Legal Document</h2>
              <p className="font-mona text-[13px] text-[#A0A0A0] mb-6">
                Requires a PDF, maximum size 10MB. Document will be visible to all members.
              </p>

              <form onSubmit={handleUploadSubmit} className="space-y-4 flex flex-col">
                <div>
                  <label className="block font-jetbrains text-[11px] text-white/50 uppercase mb-1.5">Document Name</label>
                  <input 
                    type="text" 
                    required
                    value={docName}
                    onChange={(e) => setDocName(e.target.value)}
                    placeholder="e.g. Acme Corp NDA 2024"
                    className="w-full bg-black/50 border border-white/10 rounded-lg px-3 py-2.5 font-mona text-[14px] text-white placeholder-white/30 focus:outline-none focus:border-[#7B2FFF]"
                  />
                </div>

                <div>
                  <label className="block font-jetbrains text-[11px] text-white/50 uppercase mb-1.5">Document Type</label>
                  <select 
                    value={docType}
                    onChange={(e) => setDocType(e.target.value as LegalDocument['document_type'])}
                    className="w-full bg-black/50 border border-white/10 rounded-lg px-3 py-2.5 font-mona text-[14px] text-white focus:outline-none focus:border-[#7B2FFF]"
                  >
                    <option value="nda">📄 NDA</option>
                    <option value="equity_agreement">🤝 Equity Agreement</option>
                    <option value="freelance_contract">💼 Freelance Contract</option>
                    <option value="ip_assignment">⚖️ IP Assignment</option>
                    <option value="revenue_share">💰 Revenue Share</option>
                    <option value="other">📋 Other</option>
                  </select>
                </div>

                <div>
                  <label className="block font-jetbrains text-[11px] text-white/50 uppercase mb-3">Document File (PDF)</label>
                  <div 
                    onClick={() => document.getElementById('legal-file-input')?.click()}
                    className={`
                      w-full h-32 border-2 border-dashed rounded-2xl flex flex-col items-center justify-center cursor-pointer transition-all
                      ${selectedFile ? 'border-[#7B2FFF]/50 bg-[#7B2FFF]/5' : 'border-white/10 hover:border-white/20 hover:bg-white/5'}
                    `}
                  >
                    <input 
                      id="legal-file-input"
                      type="file" 
                      accept="application/pdf"
                      className="hidden" 
                      onChange={(e) => setSelectedFile(e.target.files?.[0] || null)}
                    />
                    {selectedFile ? (
                      <>
                        <CheckCircle2 className="w-8 h-8 text-[#7B2FFF] mb-2" />
                        <p className="font-mona text-[14px] text-white font-medium">{selectedFile.name}</p>
                        <p className="font-mona text-[12px] text-white/40 mt-1">{(selectedFile.size / 1024 / 1024).toFixed(2)} MB</p>
                      </>
                    ) : (
                      <>
                        <UploadCloud className="w-8 h-8 text-white/20 mb-2" />
                        <p className="font-mona text-[14px] text-white/60">Click to select PDF</p>
                        <p className="font-mona text-[12px] text-white/20 mt-1">Maximum size 10MB</p>
                      </>
                    )}
                  </div>
                </div>

                <div>
                  <label className="block font-jetbrains text-[11px] text-white/50 uppercase mb-1.5">Description (Optional)</label>
                  <textarea 
                    value={docDesc}
                    onChange={(e) => setDocDesc(e.target.value)}
                    placeholder="Provide additional details or context..."
                    className="w-full h-20 resize-none bg-black/50 border border-white/10 rounded-lg px-3 py-2.5 font-mona text-[14px] text-white placeholder-white/30 focus:outline-none focus:border-[#7B2FFF] custom-scrollbar"
                  />
                </div>

                {/* Status and Action info */}
                <p className="font-mona text-[11px] text-white/30 text-center px-4">
                  Binding legal documents shared with all workspace members. PDF only.
                </p>

                <div className="flex items-center gap-3 pt-4 mt-2 border-t border-white/[0.08]">
                  <ShinyButton 
                    type="button" 
                    variant="ghost" 
                    onClick={() => setIsUploadModalOpen(false)}
                    className="flex-1 border border-white/10 text-white/70"
                  >
                    Cancel
                  </ShinyButton>
                  <ShinyButton 
                    type="submit" 
                    disabled={isUploading || !docName || !selectedFile}
                    className="flex-1 bg-[#7B2FFF] text-white hover:bg-[#6A25E8] disabled:opacity-50"
                  >
                    {isUploading ? 'Uploading...' : 'Upload Document'}
                  </ShinyButton>
                </div>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

    </div>
  )
}


'use client'

import React, { useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { X, ImagePlus, Loader2, CheckCircle2, AlertCircle } from 'lucide-react'
import { UploadButton } from '@/utils/uploadthing'
import { toast } from 'sonner'
import Image from 'next/image'
import { cn } from '@/lib/utils/cn'

interface FeedbackModalProps {
  isOpen: boolean
  onClose: () => void
}

export function FeedbackModal({ isOpen, onClose }: FeedbackModalProps) {
  const [type, setType] = useState<'feedback' | 'report'>('feedback')
  const [message, setMessage] = useState('')
  const [attachmentUrl, setAttachmentUrl] = useState<string | null>(null)
  
  const [isLoading, setIsLoading] = useState(false)
  const [isSuccess, setIsSuccess] = useState(false)
  const [isError, setIsError] = useState<string | null>(null)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!message.trim() || message.length < 10) {
      toast.error('Message must be at least 10 characters long.')
      return
    }
    if (message.length > 600) {
      toast.error('Message limit is 600 characters.')
      return
    }

    setIsLoading(true)
    setIsError(null)

    try {
      const res = await fetch('/api/feedback/submit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type,
          message,
          attachment_url: attachmentUrl
        })
      })

      const contentType = res.headers.get('content-type')
      if (!contentType || !contentType.includes('application/json')) {
        throw new TypeError("Server returned an invalid response. Please try again.")
      }

      const data = await res.json()

      if (!res.ok) {
        if (res.status === 429) {
          setIsError('You can submit feedback/issue once per day.')
        } else {
          setIsError(data.error || 'Failed to submit.')
        }
        return
      }

      setIsSuccess(true)
      setTimeout(() => {
        handleClose()
      }, 3000)
    } catch (err: any) {
      setIsError(err.message || 'An unexpected error occurred.')
    } finally {
      setIsLoading(false)
    }
  }

  const handleClose = () => {
    setType('feedback')
    setMessage('')
    setAttachmentUrl(null)
    setIsLoading(false)
    setIsSuccess(false)
    setIsError(null)
    onClose()
  }

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center pointer-events-none px-4">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="absolute inset-0 bg-black/70 backdrop-blur-md pointer-events-auto"
          />

          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 20 }}
            className="relative w-full max-w-[500px] overflow-hidden rounded-[24px] pointer-events-auto bg-[#0a0a0a]"
          >
            {/* Glossy Border Effects */}
            <div className="absolute inset-0 rounded-[24px] pointer-events-none border border-white/10" />
            
            {/* Dynamic Background Glow */}
            <div className={cn(
              "absolute -top-32 -left-32 w-64 h-64 blur-[80px] rounded-full opacity-20 pointer-events-none transition-colors duration-500",
              type === 'feedback' ? "bg-brand-cyan" : "bg-red-500"
            )} />

            {/* Header */}
            <div className="relative px-8 pt-8 pb-6 border-b border-white/5 flex items-start justify-between">
              <div>
                <h2 className="font-lexend font-bold text-2xl text-white">
                  {type === 'feedback' ? 'Send Feedback' : 'Report an Issue'}
                </h2>
                <p className="font-mona text-sm text-[#A0A0A0] mt-1">
                  {type === 'feedback' 
                    ? 'Help us improve DEVOCEAN with your ideas.'
                    : 'Found a bug? Let us know so we can fix it.'}
                </p>
              </div>
              <button
                disabled={isLoading}
                onClick={handleClose}
                className="w-8 h-8 rounded-full bg-white/5 hover:bg-white/10 flex items-center justify-center text-[#888] hover:text-white transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Content Area */}
            <div className="relative p-8">
              {isSuccess ? (
                <motion.div 
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="flex flex-col items-center text-center py-6"
                >
                  <div className="w-16 h-16 rounded-full bg-green-500/10 flex items-center justify-center mb-6">
                    <CheckCircle2 className="w-8 h-8 text-green-500" />
                  </div>
                  <h3 className="font-lexend font-bold text-xl text-white mb-2">Thank You!</h3>
                  <p className="font-mona text-[#A0A0A0]">
                    Your {type === 'feedback' ? 'feedback' : 'report'} has been received. Our team will review it shortly.
                  </p>
                </motion.div>
              ) : (
                <form onSubmit={handleSubmit} className="flex flex-col gap-6">
                  
                  {/* Type Selector */}
                  <div className="flex bg-[#111] p-1 rounded-xl">
                    <button
                      type="button"
                      onClick={() => setType('feedback')}
                      className={cn(
                        "flex-1 py-2 font-lexend text-[13px] font-medium rounded-lg transition-all",
                        type === 'feedback' 
                          ? "bg-brand-cyan/20 text-brand-cyan shadow-sm" 
                          : "text-[#888] hover:text-white"
                      )}
                    >
                      Feedback
                    </button>
                    <button
                      type="button"
                      onClick={() => setType('report')}
                      className={cn(
                        "flex-1 py-2 font-lexend text-[13px] font-medium rounded-lg transition-all",
                        type === 'report' 
                          ? "bg-red-500/20 text-red-500 shadow-sm" 
                          : "text-[#888] hover:text-white"
                      )}
                    >
                      Issue / Bug
                    </button>
                  </div>

                  {/* Message Input */}
                  <div className="flex flex-col gap-2">
                    <textarea
                      autoFocus
                      value={message}
                      maxLength={600}
                      onChange={(e) => setMessage(e.target.value)}
                      placeholder={type === 'feedback' ? "What's on your mind?" : "Describe the issue..."}
                      className="w-full bg-[#111] border border-white/5 focus:border-brand-cyan/30 rounded-xl p-4 text-white font-mona text-[14px] leading-relaxed resize-none h-32 outline-none transition-colors custom-scrollbar"
                    />
                    <div className="flex justify-end px-1 -mt-1">
                      <span className={cn(
                        "font-mona text-[11px] font-medium tracking-wide",
                        message.length >= 600 ? "text-red-500" : "text-[#666]"
                      )}>
                        {message.length} / 600
                      </span>
                    </div>
                  </div>

                  {/* Attachment Section (Optional) */}
                  {type === 'report' && (
                     <div className="flex flex-col gap-2">
                        <label className="font-mona text-[12px] font-medium text-[#888] uppercase tracking-wider pl-1">
                          Attachment (Optional Screenshot)
                        </label>
                        {!!attachmentUrl ? (
                          <div className="relative w-full h-32 rounded-xl overflow-hidden border border-white/10 group">
                            <Image src={attachmentUrl} alt="Attached screenshot" fill className="object-cover" />
                            <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                              <button 
                                type="button"
                                onClick={() => setAttachmentUrl(null)}
                                className="px-4 py-2 bg-red-500/80 hover:bg-red-500 text-white font-lexend text-[13px] rounded-lg transition-colors border border-red-500/50"
                              >
                                Remove Image
                              </button>
                            </div>
                          </div>
                        ) : (
                          <div className="flex items-center justify-center w-full h-20 border-2 border-dashed border-white/10 rounded-xl bg-[#111] hover:bg-[#151515] hover:border-brand-cyan/30 transition-colors relative overflow-hidden group">
                            <UploadButton
                                endpoint="feedbackAttachmentUploader"
                                onClientUploadComplete={(res: any) => {
                                  if (res?.[0]) setAttachmentUrl(res[0].url)
                                  toast.success("Image attached successfully!")
                                }}
                                onUploadError={(error: Error) => {
                                  toast.error(`Upload failed: ${error.message}`)
                                }}
                                appearance={{
                                  button: "w-full h-full absolute inset-0 bg-transparent text-[#888] font-lexend text-[14px] font-medium group-hover:text-white transition-colors cursor-pointer",
                                  allowedContent: "hidden"
                                }}
                                content={{
                                  button({ ready }: any) {
                                    if (ready) return <div className="flex gap-2 items-center"><ImagePlus className="w-5 h-5 text-brand-cyan"/> <span className="mt-0.5">Add Screenshot</span></div>;
                                    return "Getting ready...";
                                  },
                                }}
                            />
                          </div>
                        )}
                     </div>
                  )}

                  {/* Error Message */}
                  {isError && (
                    <div className="bg-red-500/10 border border-red-500/20 rounded-xl p-4 flex items-start gap-3">
                      <AlertCircle className="w-5 h-5 text-red-500 shrink-0 mt-0.5" />
                      <p className="font-mona text-red-400 text-[13px] leading-relaxed">
                        {isError}
                      </p>
                    </div>
                  )}

                  {/* Submit Button */}
                  <button
                    type="submit"
                    disabled={isLoading}
                    className={cn(
                      "w-full py-4 rounded-xl font-lexend font-bold text-white transition-all shadow-lg",
                      type === 'feedback'
                        ? "bg-brand-cyan/20 text-brand-cyan hover:bg-brand-cyan hover:text-black shadow-glow-cyan/20 border border-brand-cyan/30"
                        : "bg-red-500/20 text-red-500 hover:bg-red-500 hover:text-white shadow-[0_0_20px_rgba(239,68,68,0.2)] border border-red-500/30",
                      isLoading && "opacity-50 pointer-events-none"
                    )}
                  >
                    {isLoading ? (
                      <span className="flex items-center justify-center gap-2">
                        <Loader2 className="w-5 h-5 animate-spin" />
                        Submitting...
                      </span>
                    ) : (
                      "Submit"
                    )}
                  </button>

                </form>
              )}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  )
}


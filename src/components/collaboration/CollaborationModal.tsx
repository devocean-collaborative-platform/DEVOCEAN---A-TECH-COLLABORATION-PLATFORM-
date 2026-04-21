"use client"

import React, { useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import * as Select from '@radix-ui/react-select'
import { X, Check, Briefcase, Zap, Book, Globe, Trophy, Code, AlertTriangle, Loader2, ChevronDown, Plus, Users as UsersIcon } from 'lucide-react'
import { Avatar } from '@/components/ui/Avatar'
import { ShinyButton } from '@/components/ui/ShinyButton'
import { Badge } from '@/components/ui/Badge'
import { useUser } from '@clerk/nextjs'
import { toast } from 'sonner'
import { useQueryClient } from '@tanstack/react-query'
import type { Workspace } from '@/types/workspace.types'
import type { Project } from '@/types/project.types'

export type ReceiverUser = {
  id: string
  full_name: string
  avatar_url: string | null
  primary_profession: string | null
  domainColorHex?: string
  isOnline?: boolean
}

interface CollaborationModalProps {
  isOpen: boolean
  onClose: () => void
  receiver: ReceiverUser
  existingWorkspaces: Workspace[]
  userProjects: Project[]
}

const PROJECT_PURPOSES = [
  { id: 'freelance', label: 'Freelance/Paid Work', icon: Briefcase },
  { id: 'startup', label: 'Startup/Business', icon: Zap },
  { id: 'learning', label: 'Learning/Experience', icon: Book },
  { id: 'open_source', label: 'Open Source', icon: Globe },
  { id: 'hackathon', label: 'Hackathon', icon: Trophy },
  { id: 'personal', label: 'Personal/Side Project', icon: Code },
]

const PAYMENT_TYPES = [
  { id: 'fixed', label: 'Fixed Amount' },
  { id: 'equity', label: 'Equity %' },
  { id: 'revenue_share', label: 'Revenue Share' },
  { id: 'hourly', label: 'Hourly' },
  { id: 'to_be_discussed', label: 'To Be Discussed' },
]

export function CollaborationModal({ isOpen, onClose, receiver, existingWorkspaces, userProjects }: CollaborationModalProps) {
  const { user } = useUser()
  const queryClient = useQueryClient()

  const [step, setStep] = useState(1)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [isSuccess, setIsSuccess] = useState(false)

  // Step 1: Workspace
  const [workspaceOption, setWorkspaceOption] = useState<'new' | 'existing' | ''>('')
  const [workspaceId, setWorkspaceId] = useState('')
  const [workspaceName, setWorkspaceName] = useState('')

  // Pre-fill workspace context or default to 'new' (from profile)
  React.useEffect(() => {
    if (isOpen) {
      // Always reset to step 1 and clear selection when opening from fresh profile
      setStep(1)
      setWorkspaceOption('')
      setWorkspaceId('')
      setWorkspaceName('')
    }
  }, [isOpen])

  // ── Scroll Lock Removed ──
  // User explicitly requested "ALOUGHT IT WILL BE SCROLLABLE"

  // Step 2: Project Details
  const [projectTitle, setProjectTitle] = useState('')
  const [projectDescription, setProjectDescription] = useState('')
  const [projectPurpose, setProjectPurpose] = useState('')
  const [paymentType, setPaymentType] = useState('')
  const [paymentAmount, setPaymentAmount] = useState('')
  const [paymentTerms, setPaymentTerms] = useState('')

  // Step 3: Roles & Message
  const [senderRole, setSenderRole] = useState('')
  const [receiverRole, setReceiverRole] = useState('')
  const [message, setMessage] = useState('')
  const [attachedProjectId, setAttachedProjectId] = useState('')

  if (!isOpen) return null

  // Validators for next steps
  const canGoToStep2 = () => {
    if (existingWorkspaces.length === 0) return workspaceName.length > 0
    if (workspaceOption === 'new') return workspaceName.length > 0
    if (workspaceOption === 'existing') return workspaceId.length > 0
    return false
  }

  const canGoToStep3 = () => {
    const isPaymentRequired = projectPurpose === 'freelance' || projectPurpose === 'startup'
    let paymentValid = true
    if (isPaymentRequired && paymentType !== 'to_be_discussed' && paymentType !== 'revenue_share') {
      paymentValid = paymentAmount.length > 0
    }
    return (
      (workspaceOption === 'existing' || projectTitle.length >= 3) &&
      projectDescription.length >= 10 &&
      projectPurpose.length > 0 &&
      paymentValid
    )
  }

  const canSubmit = () => {
    return (
      senderRole.length >= 2 &&
      receiverRole.length >= 2 &&
      message.length >= 10
    )
  }

  const handleSubmit = async () => {
    if (!canSubmit()) return
    setIsSubmitting(true)

    try {
      const payload = {
        receiver_id: receiver.id,
        workspace_option: existingWorkspaces.length === 0 ? 'new' : workspaceOption,
        workspace_id: workspaceOption === 'existing' ? workspaceId : undefined,
        workspace_name: workspaceOption === 'new' || existingWorkspaces.length === 0 ? workspaceName : undefined,
        project_title: projectTitle,
        project_description: projectDescription,
        project_purpose: projectPurpose,
        sender_role: senderRole,
        receiver_role: receiverRole,
        payment_type: ['freelance', 'startup'].includes(projectPurpose) && paymentType ? paymentType : undefined,
        payment_amount: paymentAmount || undefined,
        payment_terms: paymentTerms || undefined,
        message: message,
        attached_project_id: attachedProjectId || undefined
      }

      const res = await fetch('/api/collaboration/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      })

      if (!res.ok) {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const data = await res.json() as any

        // ── Moderation gate — not an error, a platform restriction ──
        if (res.status === 403) {
          toast.warning(data.message || 'Your account is restricted from sending collaboration requests.', { duration: 5000 })
          setIsSubmitting(false)
          return
        }

        // 409 = already have a pending request
        if (res.status === 409) {
          toast.error('⚠️ You already have a pending request with this user. Wait for their response first.', {
            duration: 8000,
          })
          setIsSubmitting(false)
          return
        }

        // 429 = rate / monthly / tier limit exceeded
        if (res.status === 429) {
          window.dispatchEvent(new CustomEvent('nebula-upgrade-trigger', { detail: 'collab_limit' }))
          setIsSubmitting(false)
          onClose() // Close the collab modal to show the upgrade popup clearly
          return
        }

        throw new Error(data.message || data.error || 'Failed to send request')
      }

      // Success flow
      setIsSuccess(true)
      queryClient.invalidateQueries({ queryKey: ['workspaces'] })
      queryClient.invalidateQueries({ queryKey: ['collaboration_requests'] })
      toast.success(`Request sent to ${receiver.full_name}!`)
      // Notify any mounted active-team page to refetch
      window.dispatchEvent(new CustomEvent('nebula:workspace:refresh'))
      
      setTimeout(() => {
        setIsSuccess(false)
        onClose()
      }, 600)
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    } catch (err: any) {
      toast.error(err.message || 'Something went wrong')
      setIsSubmitting(false)
    }
  }

  const isShowPayment = projectPurpose === 'freelance' || projectPurpose === 'startup'

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
        {/* Backdrop */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="absolute inset-0 bg-black/40 backdrop-blur-xl"
        />

        {/* Modal Container */}
        <motion.div
          initial={{ scale: 0.95, opacity: 0, y: 20 }}
          animate={{ scale: isSuccess ? 1.05 : 1, opacity: isSuccess ? 0 : 1, y: 0 }}
          exit={{ scale: 0.95, opacity: 0, y: 20 }}
          transition={{ duration: 0.3 }}
          className="relative z-10 w-full max-w-2xl flex flex-col max-h-[90vh] overflow-hidden"
          style={{
            background: 'linear-gradient(145deg, #161616, #0A0A0A, #111111)',
            borderRadius: '16px',
            border: '1px solid rgba(255,255,255,0.06)',
            boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.8)'
          }}
        >
          {/* Header */}
          <div className="flex items-center justify-between px-6 py-4 border-b border-white/[0.06]">
            <div className="flex items-center gap-4">
              <Avatar
                src={receiver.avatar_url}
                alt={receiver.full_name}
                size="md"
                ring="domain"
                domainColorHex={receiver.domainColorHex}
                isOnline={receiver.isOnline}
              />
              <div>
                <h2 className="font-lexend font-bold text-lg text-white flex items-center gap-2">
                  {receiver.full_name}
                  {receiver.primary_profession && (
                    <Badge variant="outline" className="font-jetbrains text-xs opacity-80">
                      {receiver.primary_profession}
                    </Badge>
                  )}
                </h2>
                <p className="font-mona text-sm text-white/50">
                  New Collaboration Request
                </p>
              </div>
            </div>
            <button
              onClick={onClose}
              className="text-white/40 hover:text-white transition-colors p-2 rounded-full hover:bg-white/5"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Progress Indicators */}
          <div className="flex gap-2 px-6 pt-6">
            {[1, 2, 3].map((s) => (
              <motion.div
                key={s}
                className="flex-1 h-[3px] rounded-[3px]"
                animate={{
                  backgroundColor: s < step ? '#7B2FFF' : s === step ? '#00D4FF' : 'rgba(255,255,255,0.10)'
                }}
                transition={{ duration: 0.3 }}
              />
            ))}
          </div>

          {/* Scrollable Content */}
          <div className="flex-1 overflow-y-auto px-6 py-6 custom-scrollbar">
            {/* ═══ STEP 1: WORKSPACE SELECTION ═══ */}
            {step === 1 && (
              <motion.div initial={{ opacity: 0, scale: 0.98 }} animate={{ opacity: 1, scale: 1 }} className="space-y-6">
                <div className="text-center mb-8">
                  <h3 className="font-lexend font-bold text-2xl text-white mb-2">
                    Start Collaboration
                  </h3>
                  <p className="font-mona text-white/50">
                    Would you like to start a new project or add {receiver.full_name.split(' ')[0]} to an existing team?
                  </p>
                </div>
                
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 max-w-lg mx-auto">
                  {/* Option: Build New Workspace */}
                  <button
                    onClick={() => setWorkspaceOption('new')}
                    className={`p-6 rounded-2xl border transition-all text-left flex flex-col gap-3 group relative overflow-hidden ${
                      workspaceOption === 'new' 
                        ? 'bg-[#7B2FFF]/10 border-[#7B2FFF] ring-4 ring-[#7B2FFF]/10' 
                        : 'bg-white/[0.03] border-white/[0.06] hover:border-white/20'
                    }`}
                  >
                    <div className={`w-12 h-12 rounded-xl flex items-center justify-center transition-colors ${
                      workspaceOption === 'new' ? 'bg-[#7B2FFF] text-white' : 'bg-white/10 text-white/40 group-hover:bg-white/20'
                    }`}>
                      <Plus className="w-6 h-6" />
                    </div>
                    <div>
                      <h4 className="font-lexend font-bold text-white">New Team Workspace</h4>
                      <p className="font-mona text-xs text-white/40 mt-1 leading-relaxed">
                        Start a fresh collaboration from scratch.
                      </p>
                    </div>
                    {workspaceOption === 'new' && (
                      <div className="absolute top-4 right-4 text-[#7B2FFF]">
                        <Check className="w-5 h-5" />
                      </div>
                    )}
                  </button>

                  {/* Option: Add to Existing Workspace */}
                  <button
                    onClick={() => setWorkspaceOption('existing')}
                    disabled={existingWorkspaces.length === 0}
                    className={`p-6 rounded-2xl border transition-all text-left flex flex-col gap-3 group relative overflow-hidden ${
                      workspaceOption === 'existing' 
                        ? 'bg-[#00D4FF]/10 border-[#00D4FF] ring-4 ring-[#00D4FF]/10' 
                        : existingWorkspaces.length === 0 
                          ? 'bg-black/20 border-white/5 opacity-50 cursor-not-allowed'
                          : 'bg-white/[0.03] border-white/[0.06] hover:border-white/20'
                    }`}
                  >
                    <div className={`w-12 h-12 rounded-xl flex items-center justify-center transition-colors ${
                      workspaceOption === 'existing' ? 'bg-[#00D4FF] text-white' : 'bg-white/10 text-white/40 group-hover:bg-white/20'
                    }`}>
                      <UsersIcon className="w-6 h-6" />
                    </div>
                    <div>
                      <h4 className="font-lexend font-bold text-white">Existing Team</h4>
                      <p className="font-mona text-xs text-white/40 mt-1 leading-relaxed">
                        {existingWorkspaces.length > 0 
                          ? `Add to one of your ${existingWorkspaces.length} teams.`
                          : "You don't own any active teams yet."}
                      </p>
                    </div>
                    {workspaceOption === 'existing' && (
                      <div className="absolute top-4 right-4 text-[#00D4FF]">
                        <Check className="w-5 h-5" />
                      </div>
                    )}
                  </button>
                </div>

                {/* Conditional Input UI Based on Selection */}
                <AnimatePresence mode="wait">
                  {workspaceOption === 'new' && (
                    <motion.div
                      key="new-input"
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -10 }}
                      className="max-w-md mx-auto mt-8 p-4 bg-white/[0.02] border border-white/[0.06] rounded-xl space-y-4"
                    >
                      <div className="space-y-2">
                        <label className="text-xs font-jetbrains text-[#7B2FFF] uppercase tracking-wider">Workspace Name / Brand</label>
                        <input
                          type="text"
                          value={workspaceName}
                          onChange={(e) => {
                            setWorkspaceName(e.target.value)
                            setProjectTitle(e.target.value) // Sync title for convenience
                          }}
                          placeholder="e.g. Project Nebula..."
                          className="w-full bg-black/40 border border-[#7B2FFF]/30 rounded-lg px-4 py-3 text-white placeholder:text-white/20 focus:outline-none focus:border-[#7B2FFF] font-mona text-sm transition-all"
                          autoFocus
                        />
                      </div>
                      <p className="text-[11px] text-white/30 font-mona leading-relaxed">
                        Tip: Choose a name that represents the team or the project brand. You will be the sole owner of this space.
                      </p>
                    </motion.div>
                  )}

                  {workspaceOption === 'existing' && (
                    <motion.div
                      key="existing-input"
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -10 }}
                      className="max-w-md mx-auto mt-8 p-4 bg-white/[0.02] border border-white/[0.06] rounded-xl space-y-4"
                    >
                      <div className="space-y-2">
                        <label className="text-xs font-jetbrains text-[#00D4FF] uppercase tracking-wider">Select Owned Workspace</label>
                        
                        <Select.Root 
                          value={workspaceId} 
                          onValueChange={(val) => {
                            setWorkspaceId(val)
                            const ws = existingWorkspaces.find(w => w.id === val)
                            if (ws) {
                              setWorkspaceName(ws.name)
                              setProjectTitle(ws.name)
                            }
                          }}
                        >
                          <Select.Trigger className="w-full flex items-center justify-between bg-black/40 border border-[#00D4FF]/30 rounded-lg px-4 py-3 text-white focus:outline-none focus:border-[#00D4FF] font-mona text-sm transition-all outline-none">
                            <Select.Value placeholder="Choose a team..." />
                            <Select.Icon>
                              <ChevronDown className="w-4 h-4 text-white/40" />
                            </Select.Icon>
                          </Select.Trigger>
                          <Select.Portal>
                            <Select.Content className="z-[100] bg-[#0A0A0A] border border-white/10 rounded-xl p-1.5 shadow-2xl animate-in fade-in zoom-in duration-200">
                              <Select.Viewport>
                                {existingWorkspaces.map(ws => (
                                  <Select.Item 
                                    key={ws.id} 
                                    value={ws.id}
                                    className="flex items-center gap-3 px-3 py-2 text-[14px] text-white/70 hover:text-white hover:bg-[#00D4FF]/10 rounded-md cursor-pointer outline-none transition-colors"
                                  >
                                    <Select.ItemText>{ws.name}</Select.ItemText>
                                    <Select.ItemIndicator>
                                      <Check className="w-4 h-4 text-[#00D4FF]" />
                                    </Select.ItemIndicator>
                                  </Select.Item>
                                ))}
                              </Select.Viewport>
                            </Select.Content>
                          </Select.Portal>
                        </Select.Root>
                      </div>
                      <p className="text-[11px] text-white/30 font-mona leading-relaxed">
                        Only workspaces where you are the **Owner** are shown here. Members will be added to this existing space.
                      </p>
                    </motion.div>
                  )}
                </AnimatePresence>
              </motion.div>
            )}

            {/* ═══ STEP 2: PROJECT DETAILS ═══ */}
            {step === 2 && (
              <motion.div initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} className="space-y-6">
                <div>
                  <h3 className="font-lexend font-medium text-lg text-white">Project Details</h3>
                  <p className="font-mona text-sm text-[#A0A0A0]">Tell {receiver.full_name.split(' ')[0]} what you are building</p>
                </div>

                {/* Hide title input for existing workspaces as it's predetermined */}
                {workspaceOption === 'new' && (
                  <div className="space-y-1">
                    <label className="text-sm font-mona text-white/60">Project Title *</label>
                    <input
                      type="text"
                      value={projectTitle}
                      onChange={(e) => setProjectTitle(e.target.value)}
                      maxLength={100}
                      placeholder="e.g. Building the future of..."
                      className="w-full bg-white/5 border border-white/[0.06] rounded-lg px-4 py-3 text-white focus:border-[#7B2FFF] focus:outline-none font-mona"
                    />
                    {projectTitle.length >= 70 && (
                      <div className="text-right text-xs text-white/40">{projectTitle.length}/100</div>
                    )}
                  </div>
                )}

                <div className="space-y-1">
                  <label className="text-sm font-mona text-white/60">Project Description *</label>
                  <textarea
                    value={projectDescription}
                    onChange={(e) => setProjectDescription(e.target.value)}
                    maxLength={500}
                    rows={4}
                    className="w-full bg-white/5 border border-white/[0.06] rounded-lg px-4 py-3 text-white focus:border-[#7B2FFF] focus:outline-none font-mona resize-none"
                  />
                  <div className="text-right text-xs text-white/40">{projectDescription.length}/500</div>
                </div>

                <div className="space-y-2">
                  <label className="text-sm font-mona text-white/60">Project Purpose *</label>
                  <div className="grid grid-cols-2 gap-3">
                    {PROJECT_PURPOSES.map(purpose => {
                      const Icon = purpose.icon
                      const isSelected = projectPurpose === purpose.id
                      return (
                        <button
                          key={purpose.id}
                          onClick={() => {
                            setProjectPurpose(purpose.id)
                            setPaymentType('')
                          }}
                          className={`flex items-center gap-3 p-3 rounded-lg border transition-all ${
                            isSelected 
                              ? 'border-[#7B2FFF]/50 bg-[#7B2FFF]/10' 
                              : 'border-white/[0.08] hover:border-white/20 hover:bg-white/5'
                          }`}
                        >
                          <Icon className={`w-5 h-5 ${isSelected ? 'text-[#7B2FFF]' : 'text-white/40'}`} />
                          <span className={`font-mona text-sm font-medium ${isSelected ? 'text-white' : 'text-white/70'}`}>
                            {purpose.label}
                          </span>
                        </button>
                      )
                    })}
                  </div>
                </div>

                {/* Conditional Payment Section */}
                <AnimatePresence>
                  {isShowPayment && (
                    <motion.div
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: 'auto' }}
                      exit={{ opacity: 0, height: 0 }}
                      className="overflow-hidden"
                    >
                      <div className="bg-[#F59E0B]/[0.06] border border-[#F59E0B]/25 rounded-[10px] p-[14px] mt-2 space-y-4">
                        <div className="flex flex-wrap gap-2">
                          {PAYMENT_TYPES.map(type => (
                            <button
                              key={type.id}
                              onClick={() => setPaymentType(type.id)}
                              className={`px-3 py-1.5 rounded-full font-mona text-xs font-medium border transition-colors ${
                                paymentType === type.id
                                  ? 'bg-[#F59E0B] text-black border-[#F59E0B]'
                                  : 'bg-black/40 text-white/60 border-white/10 hover:border-[#F59E0B]/50'
                              }`}
                            >
                              {type.label}
                            </button>
                          ))}
                        </div>

                        {paymentType && paymentType !== 'to_be_discussed' && paymentType !== 'revenue_share' && (
                          <input
                            type="text"
                            value={paymentAmount}
                            onChange={(e) => setPaymentAmount(e.target.value)}
                            placeholder={paymentType === 'fixed' ? '₹ Amount' : paymentType === 'equity' ? '% of equity' : '₹/hour'}
                            className="w-full bg-black/40 border border-white/10 rounded-lg px-3 py-2 text-white font-mona text-sm focus:border-[#F59E0B] focus:outline-none"
                          />
                        )}

                        <textarea
                          placeholder="Payment Terms (e.g. 50% on start, 50% on delivery) - Optional"
                          value={paymentTerms}
                          onChange={(e) => setPaymentTerms(e.target.value)}
                          rows={2}
                          className="w-full bg-black/40 border border-white/10 rounded-lg px-3 py-2 text-white font-mona text-sm focus:border-[#F59E0B] focus:outline-none resize-none"
                        />

                        <div className="flex gap-2 items-start mt-2">
                          <AlertTriangle className="w-4 h-4 text-[#F59E0B] shrink-0 mt-0.5" />
                          <p className="font-mona text-xs text-[#F59E0B]">
                            ⚠️ These terms show to {receiver.full_name.split(' ')[0]} before they accept. Terms lock permanently once accepted.
                          </p>
                        </div>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </motion.div>
            )}

            {/* ═══ STEP 3: ROLES & MESSAGE ═══ */}
            {step === 3 && (
              <motion.div initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} className="space-y-6">
                <div>
                  <h3 className="font-lexend font-medium text-lg text-white">Role Details</h3>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <label className="text-sm font-mona text-white/60">Your Name</label>
                    <input
                      type="text"
                      disabled
                      value={user?.fullName || ''}
                      className="w-full bg-white/5 border border-white/[0.06] rounded-lg px-4 py-2.5 text-white opacity-70 cursor-not-allowed font-mona text-sm"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-sm font-mona text-white/60">Your Role *</label>
                    <input
                      type="text"
                      value={senderRole}
                      onChange={(e) => setSenderRole(e.target.value)}
                      placeholder="e.g. Full Stack Developer"
                      maxLength={100}
                      className="w-full bg-white/5 border border-white/[0.06] rounded-lg px-4 py-2.5 text-white focus:border-[#7B2FFF] focus:outline-none font-mona text-sm"
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="text-sm font-mona text-white/60">Role Needed from {receiver.full_name.split(' ')[0]} *</label>
                  <input
                    type="text"
                    value={receiverRole}
                    onChange={(e) => setReceiverRole(e.target.value)}
                    placeholder="e.g. UI/UX Designer"
                    maxLength={100}
                    className="w-full bg-white/5 border border-white/[0.06] rounded-lg px-4 py-2.5 text-white focus:border-[#7B2FFF] focus:outline-none font-mona text-sm"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-sm font-mona text-white/60">Message *</label>
                  <textarea
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    placeholder={`Hi ${receiver.full_name.split(' ')[0]}, I came across your profile...`}
                    rows={4}
                    maxLength={500}
                    className="w-full bg-white/5 border border-white/[0.06] rounded-lg px-4 py-3 text-white focus:border-[#7B2FFF] focus:outline-none font-mona resize-none text-sm"
                  />
                  <div className="text-right text-xs text-white/40">{message.length}/500</div>
                </div>

                {userProjects.length > 0 && (
                  <div className="space-y-1">
                    <label className="text-sm font-mona text-white/60">Attach Your Project (Optional)</label>
                    <select
                      value={attachedProjectId}
                      onChange={(e) => setAttachedProjectId(e.target.value)}
                      className="w-full bg-white/5 border border-white/[0.06] rounded-lg px-4 py-3 text-white focus:border-[#7B2FFF] focus:outline-none font-mona text-sm appearance-none"
                    >
                      <option value="" className="bg-[#111] text-white">-- Select Project --</option>
                      {userProjects.map(proj => (
                        <option key={proj.id} value={proj.id} className="bg-[#111] text-white">
                          {proj.title}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                {/* Real-Time Preview Card */}
                <div className="mt-6">
                  <label className="text-xs font-jetbrains text-white/50 mb-2 block uppercase tracking-wider">Preview</label>
                  <div className="bg-[#7B2FFF]/[0.08] border border-[#7B2FFF]/20 rounded-xl p-4">
                    <div className="font-lexend font-medium text-white mb-2">{projectTitle || 'Untitled Project'}</div>
                    <div className="flex flex-wrap gap-2 mb-4">
                      {projectPurpose && (
                        <Badge variant="outline" className="bg-black/40 text-white/80 border-white/10 font-mona text-xs">
                          {PROJECT_PURPOSES.find(p => p.id === projectPurpose)?.label}
                        </Badge>
                      )}
                      {isShowPayment && paymentType && (
                        <Badge variant="outline" className="bg-[#F59E0B]/20 text-[#F59E0B] border-[#F59E0B]/30 font-mona text-xs">
                          {PAYMENT_TYPES.find(p => p.id === paymentType)?.label} {paymentAmount ? `- ${paymentAmount}` : ''}
                        </Badge>
                      )}
                    </div>
                    <div className="flex items-center gap-4 text-sm font-mona">
                      <div className="flex items-center gap-2">
                        <div className="w-6 h-6 rounded-full bg-white/10 flex items-center justify-center text-xs">You</div>
                        <span className="text-white/80">{senderRole || 'Your Role'}</span>
                      </div>
                      <div className="text-white/20">→</div>
                      <div className="flex items-center gap-2">
                        <Avatar src={receiver.avatar_url} size="sm" fallback={receiver.full_name[0]} />
                        <span className="text-[#00D4FF]">{receiverRole || 'Their Role'}</span>
                      </div>
                    </div>
                  </div>
                </div>
              </motion.div>
            )}
          </div>

          {/* Footer Navigation */}
          <div className="px-6 py-4 border-t border-white/[0.06] bg-black/20 flex justify-between gap-4">
            {step > 1 ? (
              <ShinyButton variant="default" onClick={() => setStep(step - 1)}>
                &larr; Back
              </ShinyButton>
            ) : (
              <div></div>
            )}

            {step < 3 ? (
              <ShinyButton
                variant="primary"
                onClick={() => setStep(step + 1)}
                disabled={step === 1 ? !canGoToStep2() : !canGoToStep3()}
                className="flex-1 max-w-[200px]"
              >
                Next &rarr;
              </ShinyButton>
            ) : (
              <ShinyButton
                variant="primary"
                onClick={handleSubmit}
                disabled={!canSubmit() || isSubmitting}
                className="flex-1 w-full"
              >
                {isSubmitting ? (
                  <span className="flex items-center gap-2">
                    <Loader2 className="w-4 h-4 animate-spin" /> Sending...
                  </span>
                ) : (
                  <span className="flex items-center gap-2">
                    <span className="text-xl">🚀</span> Send Collaboration Request
                  </span>
                )}
              </ShinyButton>
            )}
          </div>

          {/* Success Overlay */}
          <AnimatePresence>
            {isSuccess && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="absolute inset-0 z-50 flex items-center justify-center bg-transparent backdrop-blur-md"
              >
                <div className="w-20 h-20 bg-status-success rounded-full flex items-center justify-center animate-bounce shadow-[0_0_40px_rgba(34,197,94,0.6)]">
                  <Check className="w-10 h-10 text-white" strokeWidth={3} />
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </motion.div>
      </div>
    </AnimatePresence>
  )
}

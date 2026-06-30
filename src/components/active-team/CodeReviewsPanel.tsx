'use client'

import React, { useMemo, useState } from 'react'
import { GitPullRequest } from 'lucide-react'
import { CodeReviewRequestCard } from '@/components/workspace/CodeReviewRequestCard'
import { CreateCodeReviewModal } from '@/components/workspace/CreateCodeReviewModal'
import type { Workspace } from '@/types/workspace.types'
import type { MemberWithUser } from '@/types/workspace.types'
import type { DecryptedMessage } from '@/types/message.types'

interface CodeReviewsPanelProps {
  workspace: Workspace
  currentUserId: string
  members: MemberWithUser[]
  messages: DecryptedMessage[]
  canWriteMessages?: boolean
}

export function CodeReviewsPanel({
  workspace,
  currentUserId,
  members,
  messages,
  canWriteMessages = true,
}: CodeReviewsPanelProps) {
  const [isCreateCodeReviewOpen, setIsCreateCodeReviewOpen] = useState(false)

  const reviews = useMemo(
    () =>
      messages.filter(
        msg =>
          msg.message_type === 'code_review' ||
          msg.decryptedContent?.includes('"type":"code_review_request"') ||
          msg.content?.includes('"type":"code_review_request"'),
      ),
    [messages],
  )

  return (
    <div className="flex-1 overflow-y-auto p-6 custom-scrollbar">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h3 className="font-lexend font-bold text-[18px] md:text-[22px] text-white tracking-tight">Review Code</h3>
          <p className="font-mona text-[11px] md:text-[13px] text-[#A0A0A0]">Track and manage team code reviews</p>
        </div>
        {canWriteMessages && (
          <button
            onClick={() => setIsCreateCodeReviewOpen(true)}
            className="flex items-center gap-2 h-9 px-4 bg-[#22C55E] hover:bg-[#1eb054] text-white font-lexend font-bold text-[13px] rounded-lg transition-all shadow-lg shadow-[#22C55E]/10"
          >
            <GitPullRequest className="w-4 h-4" /> Request Review
          </button>
        )}
      </div>

      {reviews.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 text-center">
          <div className="w-16 h-16 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-center mb-4 text-[#22C55E]/50">
            <GitPullRequest className="w-7 h-7" />
          </div>
          <p className="font-lexend font-medium text-white/60 mb-1">No active reviews</p>
          <p className="font-mona text-[13px] text-white/30">Submit a pull request or code snippet for the team to review.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {reviews.map(msg => (
            <CodeReviewRequestCard
              key={msg.id}
              message={msg}
              currentUserId={currentUserId}
              members={members}
              workspaceId={workspace.id}
            />
          ))}
        </div>
      )}

      <CreateCodeReviewModal
        isOpen={isCreateCodeReviewOpen}
        onClose={() => setIsCreateCodeReviewOpen(false)}
        workspaceId={workspace.id}
        currentUserId={currentUserId}
        members={members}
      />
    </div>
  )
}

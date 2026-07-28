// src/features/github-activity/services/prService.ts
import type { PRThread, PRComment, PRDiff, AuditEntry } from '../types'
import { MergeMethod, CommentType } from '../types'

const base = (wid: string) => `/api/workspaces/${wid}/github`

export const prService = {
  getPRThreads: async (workspaceId: string, repoUrl?: string): Promise<PRThread[]> => {
    let url = `${base(workspaceId)}/pr-threads`
    if (repoUrl) url += `?repo=${encodeURIComponent(repoUrl)}`
    const res = await fetch(url)
    if (!res.ok) throw new Error((await res.json()).error ?? 'Failed to fetch PRs')
    return res.json()
  },

  getPRComments: async (workspaceId: string, threadId: string): Promise<PRComment[]> => {
    const res = await fetch(`${base(workspaceId)}/pr-threads/${threadId}/comments`)
    if (!res.ok) throw new Error((await res.json()).error ?? 'Failed to fetch comments')
    return res.json()
  },

  getPRDiff: async (workspaceId: string, prNumber: number): Promise<PRDiff> => {
    const res = await fetch(`${base(workspaceId)}/pr-diff/${prNumber}`)
    if (!res.ok) throw new Error((await res.json()).error ?? 'Failed to fetch diff')
    return res.json()
  },

  getAuditTrail: async (workspaceId: string, threadId: string): Promise<AuditEntry[]> => {
    const res = await fetch(`${base(workspaceId)}/pr-threads/${threadId}/audit`)
    if (!res.ok) throw new Error('Failed to fetch audit trail')
    return res.json()
  },

  submitComment: async (
    workspaceId: string,
    threadId: string,
    body: string,
    type: CommentType = CommentType.GENERAL,
    filePath?: string,
    lineNumber?: number
  ): Promise<PRComment> => {
    const res = await fetch(`${base(workspaceId)}/pr-threads/${threadId}/comments`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ body, comment_type: type, file_path: filePath, line_number: lineNumber }),
    })
    if (!res.ok) throw new Error((await res.json()).error ?? 'Failed to post comment')
    return res.json()
  },

  submitReview: async (
    workspaceId: string,
    threadId: string,
    action: 'approved' | 'changes_requested',
    note?: string
  ): Promise<void> => {
    const res = await fetch(`${base(workspaceId)}/pr-threads/${threadId}/review`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action, note }),
    })
    if (!res.ok) throw new Error((await res.json()).error ?? 'Review failed')
  },

  mergePR: async (
    workspaceId: string,
    threadId: string,
    prNumber: number,
    method: MergeMethod = MergeMethod.MERGE
  ): Promise<void> => {
    const res = await fetch(`${base(workspaceId)}/pr-threads/${threadId}/merge`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ pr_number: prNumber, merge_method: method }),
    })
    if (!res.ok) throw new Error((await res.json()).error ?? 'Merge failed')
  },

  resolveComment: async (workspaceId: string, commentId: string): Promise<void> => {
    const res = await fetch(`${base(workspaceId)}/pr-comments/${commentId}/resolve`, {
      method: 'PATCH',
    })
    if (!res.ok) throw new Error('Failed to resolve comment')
  },
}

// src/features/github-activity/hooks/usePRActions.ts
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { prService } from '../services/prService'
import { CommentType, MergeMethod } from '../types'

export function usePRActions(workspaceId: string) {
  const queryClient = useQueryClient()

  const invalidateThreads = () =>
    queryClient.invalidateQueries({ queryKey: ['pr-threads', workspaceId] })

  const submitComment = useMutation({
    mutationFn: ({
      threadId, body, type = CommentType.GENERAL, filePath, lineNumber,
    }: { threadId: string; body: string; type?: CommentType; filePath?: string; lineNumber?: number }) =>
      prService.submitComment(workspaceId, threadId, body, type, filePath, lineNumber),
    onSuccess: (_, { threadId }) =>
      queryClient.invalidateQueries({ queryKey: ['pr-comments', threadId] }),
  })

  const submitReview = useMutation({
    mutationFn: ({
      threadId, action, note,
    }: { threadId: string; action: 'approved' | 'changes_requested'; note?: string }) =>
      prService.submitReview(workspaceId, threadId, action, note),
    onSuccess: invalidateThreads,
  })

  const mergePR = useMutation({
    mutationFn: ({
      threadId, prNumber, method = MergeMethod.MERGE,
    }: { threadId: string; prNumber: number; method?: MergeMethod }) =>
      prService.mergePR(workspaceId, threadId, prNumber, method),
    onSuccess: invalidateThreads,
  })

  const resolveComment = useMutation({
    mutationFn: ({ commentId, threadId }: { commentId: string; threadId: string }) =>
      prService.resolveComment(workspaceId, commentId),
    onSuccess: (_, { threadId }) =>
      queryClient.invalidateQueries({ queryKey: ['pr-comments', threadId] }),
  })

  return { submitComment, submitReview, mergePR, resolveComment }
}

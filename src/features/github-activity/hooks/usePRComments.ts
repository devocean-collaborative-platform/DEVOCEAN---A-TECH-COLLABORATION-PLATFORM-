// src/features/github-activity/hooks/usePRComments.ts
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect } from 'react'
import { createClient } from '@/lib/supabase/client'
import { prService } from '../services/prService'
import type { PRComment } from '../types'

export function usePRComments(workspaceId: string, threadId: string | null) {
  const queryClient = useQueryClient()

  const query = useQuery<PRComment[]>({
    queryKey: ['pr-comments', threadId],
    queryFn: () => prService.getPRComments(workspaceId, threadId!),
    enabled: !!threadId,
    staleTime: 10_000,
  })

  useEffect(() => {
    if (!threadId) return
    const supabase = createClient()
    const channel = supabase
      .channel(`pr-comments-${threadId}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'pr_review_comments', filter: `thread_id=eq.${threadId}` },
        () => queryClient.invalidateQueries({ queryKey: ['pr-comments', threadId] })
      )
      .subscribe()

    return () => { supabase.removeChannel(channel) }
  }, [threadId, queryClient])

  return query
}

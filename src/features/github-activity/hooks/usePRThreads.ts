// src/features/github-activity/hooks/usePRThreads.ts
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect } from 'react'
import { createClient } from '@/lib/supabase/client'
import { prService } from '../services/prService'
import type { PRThread } from '../types'

export function usePRThreads(workspaceId: string, repoUrl?: string) {
  const queryClient = useQueryClient()

  const query = useQuery<PRThread[]>({
    queryKey: ['pr-threads', workspaceId, repoUrl],
    queryFn: () => prService.getPRThreads(workspaceId, repoUrl),
    staleTime: 30_000,
  })

  // Realtime: invalidate on any change to pr_review_threads for this workspace
  useEffect(() => {
    const supabase = createClient()
    const channel = supabase
      .channel(`pr-threads-${workspaceId}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'pr_review_threads', filter: `workspace_id=eq.${workspaceId}` },
        () => queryClient.invalidateQueries({ queryKey: ['pr-threads', workspaceId] })
      )
      .subscribe()

    return () => { supabase.removeChannel(channel) }
  }, [workspaceId, queryClient])

  return query
}

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import type { GitHubBranch } from '../types'

export function useBranches(workspaceId: string, repo?: string) {
  return useQuery<GitHubBranch[]>({
    queryKey: ['github-branches', workspaceId, repo],
    queryFn: async () => {
      if (!workspaceId) return []
      const url = new URL(`${window.location.origin}/api/workspaces/${workspaceId}/github/branches`)
      if (repo) url.searchParams.set('repo', repo)
      const res = await fetch(url.toString())
      if (!res.ok) {
        const data = await res.json()
        throw new Error(data?.error ?? 'Failed to fetch branches')
      }
      return res.json()
    },
    enabled: !!workspaceId,
    refetchInterval: 30000,
  })
}

export interface CreateBranchParams {
  branchName: string
  baseBranch: string
  assigneeId?: string
  taskType?: string
}

export function useCreateBranch(workspaceId: string, repo?: string) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (params: CreateBranchParams) => {
      const url = new URL(`${window.location.origin}/api/workspaces/${workspaceId}/github/branches`)
      if (repo) url.searchParams.set('repo', repo)
      const res = await fetch(url.toString(), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(params),
      })
      if (!res.ok) {
        const data = await res.json()
        throw new Error(data?.error ?? 'Failed to create branch')
      }
      return res.json()
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['github-branches', workspaceId, repo] })
    },
  })
}

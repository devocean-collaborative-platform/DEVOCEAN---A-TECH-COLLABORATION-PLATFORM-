// src/features/github-activity/hooks/useRepoInvite.ts
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { repoService } from '../services/repoService'
import { GitHubRole } from '../types'

export function useRepoInvite(workspaceId: string) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({
      userId, githubUsername, role,
    }: { userId: string; githubUsername: string; role: GitHubRole }) =>
      repoService.inviteContributor(workspaceId, userId, githubUsername, role),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: ['github-members', workspaceId] }),
  })
}

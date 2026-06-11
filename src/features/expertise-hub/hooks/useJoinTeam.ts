import { useMutation, useQueryClient } from '@tanstack/react-query';
import { proposalService } from '../services/proposalService';

export const useJoinTeam = (postId: string) => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ proposalId, workspaceId }: { proposalId: string, workspaceId: string }) => 
      proposalService.joinTeamFromProposal(proposalId, workspaceId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['proposals', postId] });
      queryClient.invalidateQueries({ queryKey: ['hub-posts'] });
    },
  });
};

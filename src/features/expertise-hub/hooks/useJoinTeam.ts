import { useMutation, useQueryClient } from '@tanstack/react-query';
import { proposalService } from '../services/proposalService';

export const useJoinTeam = (postId: string) => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ proposalId, workspaceId, closeRole }: { proposalId: string, workspaceId: string, closeRole: boolean }) => 
      proposalService.joinTeamFromProposal(proposalId, workspaceId, closeRole),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['proposals', postId] });
      queryClient.invalidateQueries({ queryKey: ['hub-posts'] });
    },
  });
};

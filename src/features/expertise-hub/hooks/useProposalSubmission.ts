import { useMutation, useQueryClient } from '@tanstack/react-query';
import { proposalService } from '../services/proposalService';
import { HubProposal, ProposalStatus } from '../types';

export const useProposalSubmission = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: proposalService.submitProposal,
    onMutate: async (newProposal) => {
      await queryClient.cancelQueries({ queryKey: ['my-proposals'] });

      const previousProposals = queryClient.getQueryData(['my-proposals']);

      queryClient.setQueryData(['my-proposals'], (old: any) => {
        const tempProposal = {
          ...newProposal,
          id: Math.random().toString(),
          status: ProposalStatus.PENDING,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        };
        return old ? [tempProposal, ...old] : [tempProposal];
      });

      return { previousProposals };
    },
    onError: (err, newProposal, context) => {
      if (context?.previousProposals) {
        queryClient.setQueryData(['my-proposals'], context.previousProposals);
      }
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['my-proposals'] });
    },
  });
};

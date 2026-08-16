import { createClient } from '@/lib/supabase/client';
import { HubProposal, ProposalStatus } from '../types';

const supabase = createClient();

export const proposalService = {
  async submitProposal(proposalData: Partial<HubProposal>) {
    const res = await fetch('/api/expertise-hub/proposals', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(proposalData)
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.message || err.error || 'Failed to submit proposal');
    }
    const data = await res.json();
    return data.proposal as HubProposal;
  },

  async withdrawProposal(proposalId: string) {
    const { data, error } = await (supabase as any)
      .from('expertise_hub_proposals')
      .update({ status: ProposalStatus.WITHDRAWN })
      .eq('id', proposalId)
      .select()
      .maybeSingle();
    if (error) throw error;
    return data as HubProposal;
  },

  async getProposalsForPost(postId: string) {
    const res = await fetch(`/api/expertise-hub/posts/${postId}/proposals`);
    if (!res.ok) {
      throw new Error('Failed to fetch proposals');
    }
    const data = await res.json();
    return data.proposals || [];
  },

  async getMyProposals(developerId: string) {
    const { data, error } = await supabase
      .from('expertise_hub_proposals')
      .select('*, post:expertise_hub_posts(*), role:expertise_hub_roles(*)')
      .eq('developer_id', developerId)
      .order('created_at', { ascending: false });
    if (error) throw error;
    return data;
  },

  async respondToProposal(proposalId: string, action: ProposalStatus, note?: string) {
    const res = await fetch(`/api/expertise-hub/proposals/${proposalId}/respond`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action, owner_note: note })
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.message || err.error || 'Failed to respond to proposal');
    }
    return { id: proposalId, status: action } as HubProposal;
  },

  async joinTeamFromProposal(proposalId: string, workspaceId: string, closeRole: boolean = true) {
    const res = await fetch(`/api/expertise-hub/proposals/${proposalId}/respond`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'ACCEPTED', workspace_id: workspaceId, close_role: closeRole })
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.message || err.error || 'Failed to accept proposal');
    }
    const data = await res.json();
    if (res.ok && data.success === false) {
      throw new Error(data.message || data.error || 'Failed to accept proposal');
    }
    return { id: proposalId, status: ProposalStatus.ACCEPTED } as HubProposal;
  }
};

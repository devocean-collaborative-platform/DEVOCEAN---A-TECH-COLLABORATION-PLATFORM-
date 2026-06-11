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
      .single();
    if (error) throw error;
    return data as HubProposal;
  },

  async getProposalsForPost(postId: string) {
    const { data, error } = await supabase
      .from('expertise_hub_proposals')
      .select('*, developer:users(*)')
      .eq('post_id', postId)
      .order('created_at', { ascending: false });
    if (error) throw error;
    return data;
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
    const { data, error } = await (supabase as any)
      .from('expertise_hub_proposals')
      .update({ status: action, owner_note: note, responded_at: new Date().toISOString() })
      .eq('id', proposalId)
      .select()
      .single();
    if (error) throw error;
    return data as HubProposal;
  },

  async joinTeamFromProposal(proposalId: string, workspaceId: string) {
    const { data, error } = await (supabase as any)
      .from('expertise_hub_proposals')
      .update({ 
        status: ProposalStatus.ACCEPTED, 
        joined_workspace_id: workspaceId,
        responded_at: new Date().toISOString()
      })
      .eq('id', proposalId)
      .select()
      .single();
    if (error) throw error;
    return data as HubProposal;
  }
};

import { createClient } from '@/lib/supabase/client';
import { HubRole, RoleStatus } from '../types';

const supabase = createClient();

export const hubRoleService = {
  async createRole(postId: string, roleData: Partial<HubRole>) {
    const { data, error } = await (supabase as any)
      .from('expertise_hub_roles')
      .insert({ ...roleData, post_id: postId })
      .select()
      .single();
    if (error) throw error;
    return data as HubRole;
  },

  async toggleRoleStatus(roleId: string, status: RoleStatus) {
    const { data, error } = await (supabase as any)
      .from('expertise_hub_roles')
      .update({ status })
      .eq('id', roleId)
      .select()
      .single();
    if (error) throw error;
    return data as HubRole;
  },

  async getRolesByPost(postId: string) {
    const { data, error } = await supabase
      .from('expertise_hub_roles')
      .select('*')
      .eq('post_id', postId)
      .order('sort_order', { ascending: true });
    if (error) throw error;
    return data as HubRole[];
  }
};

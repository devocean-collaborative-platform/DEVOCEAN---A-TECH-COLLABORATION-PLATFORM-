import { createClient } from '@/lib/supabase/client';
import { HubPost, HubFilters } from '../types';

const supabase = createClient();

export const hubPostService = {
  async getHubPosts(filters: HubFilters, cursor?: string, limit: number = 12) {
    const params = new URLSearchParams();
    if (cursor) params.set('cursor', cursor);
    if (filters.techDomain) params.set('domain', filters.techDomain);
    if (filters.status) params.set('status', filters.status);
    if (filters.searchTerm) params.set('search', filters.searchTerm);
    params.set('limit', String(limit));

    const res = await fetch(`/api/expertise-hub/posts?${params.toString()}`);
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || 'Failed to fetch posts');
    }
    const data = await res.json();
    // API returns { posts, next_cursor, has_more }
    return (data.posts ?? []) as HubPost[];
  },

  async getHubPostById(id: string) {
    const { data, error } = await (supabase as any)
      .from('expertise_hub_posts')
      .select('*, roles:expertise_hub_roles(*)')
      .eq('id', id)
      .single();
    if (error) throw error;
    return data as HubPost;
  },

  async createHubPost(postData: any) {
    const res = await fetch('/api/expertise-hub/posts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(postData)
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Failed to create post');
    return data.post as HubPost;
  },

  async updateHubPost(id: string, postData: Partial<HubPost>) {
    const res = await fetch(`/api/expertise-hub/posts/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(postData)
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Failed to update post');
    return data.post as HubPost;
  },

  async hardDeleteHubPost(id: string) {
    const res = await fetch(`/api/expertise-hub/posts?id=${id}`, {
      method: 'DELETE'
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || 'Failed to permanently delete post');
    }
    return true;
  },

  async toggleInterest(postId: string, userId: string) {
    const res = await fetch('/api/expertise-hub/interests', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ postId })
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || 'Failed to toggle interest');
    }
    const data = await res.json();
    return data.interested; // true if added, false if removed
  }
};

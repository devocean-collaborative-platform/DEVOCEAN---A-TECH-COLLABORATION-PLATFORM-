import { auth } from '@clerk/nextjs/server';
import { createAdminClient } from '@/lib/supabase/server';
import { getSupabaseUserId, unauthorizedResponse } from '@/lib/auth';
import type { NextRequest } from 'next/server';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const postId = searchParams.get('postId');

    if (!postId) {
      return Response.json({ error: 'postId is required' }, { status: 400 });
    }

    const adminClient = await createAdminClient();

    const { data: comments, error } = await (adminClient as any)
      .from('expertise_hub_comments')
      .select(`
        id, post_id, user_id, content, created_at,
        user:user_id ( id, full_name, avatar_url, username )
      `)
      .eq('post_id', postId)
      .order('created_at', { ascending: true });

    if (error) {
      console.error('[hub/comments] GET error:', error);
      return Response.json({ error: 'Failed to fetch comments' }, { status: 500 });
    }

    return Response.json({ comments: comments || [] }, { status: 200 });
  } catch (err: any) {
    console.error('[hub/comments] Unexpected GET error:', err);
    return Response.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const { userId: clerkId } = await auth();
    if (!clerkId) return unauthorizedResponse();

    const supabaseUserId = await getSupabaseUserId(clerkId);
    if (!supabaseUserId) return Response.json({ error: 'User not found' }, { status: 404 });

    const body = await request.json();
    const { postId, content } = body;

    if (!postId || !content || content.trim().length === 0) {
      return Response.json({ error: 'postId and content are required' }, { status: 400 });
    }

    const adminClient = await createAdminClient();

    const { data: comment, error } = await (adminClient as any)
      .from('expertise_hub_comments')
      .insert({
        post_id: postId,
        user_id: supabaseUserId,
        content: content.trim(),
      })
      .select(`
        id, post_id, user_id, content, created_at,
        user:user_id ( id, full_name, avatar_url, username )
      `)
      .single();

    if (error) {
      console.error('[hub/comments] POST error:', error);
      return Response.json({ error: 'Failed to add comment' }, { status: 500 });
    }

    return Response.json({ comment }, { status: 201 });
  } catch (err: any) {
    console.error('[hub/comments] Unexpected POST error:', err);
    return Response.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const { userId: clerkId } = await auth();
    if (!clerkId) return unauthorizedResponse();

    const supabaseUserId = await getSupabaseUserId(clerkId);
    if (!supabaseUserId) return Response.json({ error: 'User not found' }, { status: 404 });

    const { searchParams } = new URL(request.url);
    const commentId = searchParams.get('commentId');

    if (!commentId) {
      return Response.json({ error: 'commentId is required' }, { status: 400 });
    }

    const adminClient = await createAdminClient();

    // Verify ownership
    const { data: existing } = await (adminClient as any)
      .from('expertise_hub_comments')
      .select('user_id, post:post_id(owner_id)')
      .eq('id', commentId)
      .single();

    if (!existing) {
      return Response.json({ error: 'Comment not found' }, { status: 404 });
    }

    const isCommentAuthor = existing.user_id === supabaseUserId;
    const isPostOwner = existing.post?.owner_id === supabaseUserId;

    if (!isCommentAuthor && !isPostOwner) {
      return Response.json({ error: 'Forbidden' }, { status: 403 });
    }

    const { error } = await (adminClient as any)
      .from('expertise_hub_comments')
      .delete()
      .eq('id', commentId);

    if (error) {
      console.error('[hub/comments] DELETE error:', error);
      return Response.json({ error: 'Failed to delete comment' }, { status: 500 });
    }

    return Response.json({ success: true }, { status: 200 });
  } catch (err: any) {
    console.error('[hub/comments] Unexpected DELETE error:', err);
    return Response.json({ error: 'Internal server error' }, { status: 500 });
  }
}

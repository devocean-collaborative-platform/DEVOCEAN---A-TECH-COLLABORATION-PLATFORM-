import { createAdminClient } from '@/lib/supabase/server'
import { NextResponse } from 'next/server'
import { auth } from '@clerk/nextjs/server'

export async function GET() {
  try {
    const { userId } = await auth()
    if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

    const supabase = await createAdminClient()

    // 1. Fix Workspace Counts
    const { data: workspaces } = await supabase.from('workspaces').select('id')
    
    for (const ws of workspaces || []) {
      // Get real message count (non-deleted)
      const { count: msgCount } = await supabase
        .from('messages')
        .select('*', { count: 'exact', head: true })
        .eq('workspace_id', ws.id)
        .eq('is_deleted', false)

      // Get real thread count (from correct table 'discussion_threads')
      const { count: threadCount } = await supabase
        .from('discussion_threads')
        .select('*', { count: 'exact', head: true })
        .eq('workspace_id', ws.id)

      await supabase
        .from('workspaces')
        .update({ 
          message_count: msgCount || 0,
          thread_count: threadCount || 0 
        })
        .eq('id', ws.id)
    }

    // 2. Fix Opinion Comment Counts
    const { data: opinions } = await supabase.from('opinions').select('id')

    for (const op of opinions || []) {
      const { count: commentCount } = await supabase
        .from('opinion_comments')
        .select('*', { count: 'exact', head: true })
        .eq('opinion_id', op.id)

      await supabase
        .from('opinions')
        .update({ comment_count: commentCount || 0 })
        .eq('id', op.id)
    }

    return NextResponse.json({ success: true, message: 'Counts synchronized successfully' })
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
}

import { createAdminClient } from '@/lib/supabase/server'
import { auth } from '@clerk/nextjs/server'
import { getSupabaseUserId } from '@/lib/auth'
import { NextRequest, NextResponse } from 'next/server'

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ workspaceId: string }> }
) {
  try {
    const { workspaceId } = await params
    const { userId: clerkId } = await auth()
    if (!clerkId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

    const supabaseUserId = await getSupabaseUserId(clerkId)
    if (!supabaseUserId) return NextResponse.json({ error: 'User Not Found' }, { status: 404 })

    const adminClient = await createAdminClient()

    // 1. Verify membership
    const { data: member } = await adminClient
      .from('workspace_members')
      .select('id')
      .eq('workspace_id', workspaceId)
      .eq('user_id', supabaseUserId)
      .single()

    if (!member) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

    // 2. Fetch notes
    const { data: notes, error } = await adminClient
      .from('workspace_notes')
      .select('content')
      .eq('workspace_id', workspaceId)
      .single()

    if (error && error.code !== 'PGRST116') {
      throw error
    }

    return NextResponse.json({ notes: notes?.content || '' })
  } catch (error: any) {
    console.error('[NOTES_GET]', error)
    return NextResponse.json({ error: 'Internal Server Error', message: error.message }, { status: 500 })
  }
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ workspaceId: string }> }
) {
  try {
    const { workspaceId } = await params
    const { notes } = await req.json()
    const { userId: clerkId } = await auth()
    if (!clerkId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

    const supabaseUserId = await getSupabaseUserId(clerkId)
    if (!supabaseUserId) return NextResponse.json({ error: 'User Not Found' }, { status: 404 })

    const adminClient = await createAdminClient()

    // 1. Verify membership
    const { data: member } = await adminClient
      .from('workspace_members')
      .select('id')
      .eq('workspace_id', workspaceId)
      .eq('user_id', supabaseUserId)
      .single()

    if (!member) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

    // 2. Upsert notes
    const { error } = await adminClient
      .from('workspace_notes')
      .upsert({
        workspace_id: workspaceId,
        content: notes,
        last_updated_by: supabaseUserId,
        updated_at: new Date().toISOString()
      }, { onConflict: 'workspace_id' })

    if (error) throw error

    return NextResponse.json({ success: true })
  } catch (error: any) {
    console.error('[NOTES_PATCH]', error)
    return NextResponse.json({ error: 'Internal Server Error', message: error.message }, { status: 500 })
  }
}

import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@clerk/nextjs/server'
import { createAdminClient } from '@/lib/supabase/server'
import { z } from 'zod'

const Schema = z.object({
  repo_name:         z.string().min(1).max(200),
  repo_url:          z.string().url().startsWith('https://github.com/'),
  contribution_type: z.enum(['bug_fix','feature','documentation','design','tests','refactor','other']),
  description:       z.string().max(500).nullable().optional(),
  contributed_at:    z.string().nullable().optional(),
})

export async function POST(req: NextRequest) {
  const { userId: clerkId } = await auth()
  if (!clerkId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const body = await req.json()
  const parsed = Schema.safeParse(body)
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 422 })

  const supabase = await createAdminClient()
  const { data: me } = await supabase.from('users').select('id').eq('clerk_id', clerkId).single()
  if (!me) return NextResponse.json({ error: 'User not found' }, { status: 404 })

  const { data: item, error } = await supabase
    .from('open_source_contributions')
    .insert({ user_id: me.id, ...parsed.data })
    .select()
    .single()

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ item }, { status: 201 })
}

export async function DELETE(req: NextRequest) {
  const { userId: clerkId } = await auth()
  if (!clerkId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const id = req.nextUrl.searchParams.get('id')
  if (!id) return NextResponse.json({ error: 'Missing id' }, { status: 400 })

  const supabase = await createAdminClient()
  const { data: me } = await supabase.from('users').select('id').eq('clerk_id', clerkId).single()
  if (!me) return NextResponse.json({ error: 'User not found' }, { status: 404 })

  const { error } = await supabase
    .from('open_source_contributions')
    .delete()
    .eq('id', id)
    .eq('user_id', me.id)

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ success: true })
}

export async function GET() {
  const { userId: clerkId } = await auth()
  if (!clerkId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const supabase = await createAdminClient()
  const { data: me } = await supabase.from('users').select('id').eq('clerk_id', clerkId).single()
  if (!me) return NextResponse.json({ error: 'Not found' }, { status: 404 })

  const { data } = await supabase
    .from('open_source_contributions')
    .select('*')
    .eq('user_id', me.id)
    .order('created_at', { ascending: false })

  return NextResponse.json({ items: data || [] })
}


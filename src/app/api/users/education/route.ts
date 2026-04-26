import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@clerk/nextjs/server'
import { createAdminClient } from '@/lib/supabase/server'
import { z } from 'zod'

const Schema = z.object({
  institution: z.string().min(1).max(200),
  degree:      z.string().max(150).optional(),
  field:       z.string().max(150).optional(),
  start_year:  z.number().int().min(1950).max(2035).optional().nullable(),
  end_year:    z.number().int().min(1950).max(2035).optional().nullable(),
  is_current:  z.boolean().default(false),
})

export async function POST(req: NextRequest) {
  const { userId: clerkId } = await auth()
  if (!clerkId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const body = await req.json()
  const parsed = Schema.safeParse(body)
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 422 })

  const supabase = await createAdminClient()
  const { data: me } = await supabase.from('users').select('id').eq('clerk_id', clerkId).single()
  if (!me) return NextResponse.json({ error: 'Not found' }, { status: 404 })

  const { data: item, error } = await supabase
    .from('user_education')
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
  if (!me) return NextResponse.json({ error: 'Not found' }, { status: 404 })

  const { error } = await supabase
    .from('user_education')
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

  const { data } = await supabase.from('user_education').select('*').eq('user_id', me.id)
  return NextResponse.json({ items: data || [] })
}


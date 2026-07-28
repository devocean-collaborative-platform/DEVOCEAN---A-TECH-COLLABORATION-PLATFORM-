import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@clerk/nextjs/server'
import { createAdminClient } from '@/lib/supabase/server'
import { z } from 'zod'

const Schema = z.object({
  company:     z.string().min(1).max(100),
  role:        z.string().min(1).max(100),
  start_date:  z.string(),
  end_date:    z.string().nullable().optional(),
  is_current:  z.boolean().default(false),
  description: z.string().max(1000).nullable().optional(),
  tech_stack:  z.array(z.string()).nullable().optional(),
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

  // Normalize "YYYY-MM" format (from <input type="month">) to "YYYY-MM-01" which Postgres accepts as a valid date
  const normalizeDateOptional = (d: string | null | undefined): string | null => {
    if (!d) return null
    if (/^\d{4}-\d{2}$/.test(d)) return `${d}-01`
    return d
  }
  const normalizeDateRequired = (d: string): string => {
    if (/^\d{4}-\d{2}$/.test(d)) return `${d}-01`
    return d
  }

  const insertPayload = {
    ...parsed.data,
    start_date: normalizeDateRequired(parsed.data.start_date),
    end_date: normalizeDateOptional(parsed.data.end_date),
  }

  const { data: item, error } = await supabase
    .from('user_experience')
    .insert({ user_id: me.id, ...insertPayload })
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
    .from('user_experience')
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

  const { data } = await supabase.from('user_experience').select('*').eq('user_id', me.id)
  return NextResponse.json({ items: data || [] })
}


import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@clerk/nextjs/server'
import { createAdminClient } from '@/lib/supabase/server'
import { z } from 'zod'

const Schema = z.object({
  title:       z.string().min(1).max(100),
  description: z.string().optional(),
  link_url:    z.string().url().optional().or(z.literal('')),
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

  // If link_url is empty string, set it to null
  const dataToInsert = { ...parsed.data }
  if (dataToInsert.link_url === '') {
    dataToInsert.link_url = undefined
  }

  const { data: item, error } = await supabase
    .from('user_hobbies')
    .insert({ user_id: me.id, ...dataToInsert })
    .select()
    .single()

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 })
  }

  return NextResponse.json({ item }, { status: 201 })
}

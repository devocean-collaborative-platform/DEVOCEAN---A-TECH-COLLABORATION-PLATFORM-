import { NextResponse } from 'next/server'
import { auth } from '@clerk/nextjs/server'
import { createAdminClient } from '@/lib/supabase/server'

export async function POST(req: Request) {
  try {
    const { userId } = await auth()
    if (!userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { prompt_type } = await req.json()
    if (!prompt_type) {
      return NextResponse.json({ error: 'Missing prompt_type' }, { status: 400 })
    }

    const supabase = await createAdminClient()
    const { data: dbUser } = await supabase.from('users' as any).select('id').eq('clerk_id', userId).single()
    
    if (dbUser && (dbUser as any).id) {
      await supabase.from('upgrade_prompt_log' as any).insert({
        user_id: (dbUser as any).id,
        prompt_type: prompt_type
      } as any)
    }

    return NextResponse.json({ success: true })
  } catch (err: any) {
    console.error('Failed to log upgrade prompt:', err)
    return NextResponse.json({ error: err.message }, { status: 500 })
  }
}


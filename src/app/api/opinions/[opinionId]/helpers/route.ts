import { NextResponse } from 'next/server'
import { auth } from '@clerk/nextjs/server'
import { createAdminClient } from '@/lib/supabase/server'

export async function GET(req: Request, { params }: { params: Promise<{ opinionId: string }> }) {
  try {
    const { userId: clerkId } = await auth()
    if (!clerkId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

    const { opinionId } = await params
    if (!opinionId) return NextResponse.json({ error: 'Opinion ID required' }, { status: 400 })

    const supabase = await createAdminClient()
    
    const { data: helpers, error } = await supabase
      .from('signal_helpers')
      .select('users(id, full_name, username, avatar_url)')
      .eq('opinion_id', opinionId)
      
    if (error) throw error

    // Format the response to be an array of user objects
    const formattedHelpers = helpers.map(h => h.users).filter(Boolean)

    return NextResponse.json(formattedHelpers)
  } catch (error: any) {
    console.error('Signal Helpers GET Error:', error)
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
}

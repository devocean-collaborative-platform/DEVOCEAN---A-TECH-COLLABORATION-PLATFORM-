import { NextResponse } from 'next/server'
import { auth } from '@clerk/nextjs/server'
import { createAdminClient } from '@/lib/supabase/server'
import { checkOnboarding } from '@/lib/auth'

export async function POST(req: Request) {
  try {
    const { userId } = await auth()
    if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

    const onboardingResp = await checkOnboarding(userId)
    if (onboardingResp) return onboardingResp

    const { opinionId } = await req.json()
    if (!opinionId) return NextResponse.json({ error: 'Opinion ID required' }, { status: 400 })

    const supabase = await createAdminClient()
    
    // Get database user ID
    const { data: dbUser } = await supabase
      .from('users')
      .select('id')
      .eq('clerk_id', userId)
      .single()

    if (!dbUser) return NextResponse.json({ error: 'User not found' }, { status: 404 })

    // Check if already saved
    const { data: existingSave } = await supabase
      .from('opinion_saves')
      .select('id')
      .eq('opinion_id', opinionId)
      .eq('user_id', dbUser.id)
      .single()

    if (existingSave) {
      // Unsave
      const { error: deleteError } = await supabase
        .from('opinion_saves')
        .delete()
        .eq('id', existingSave.id)

      if (deleteError) throw deleteError
      return NextResponse.json({ saved: false })
    } else {
      // Save
      const { error: insertError } = await supabase
        .from('opinion_saves')
        .insert({
          opinion_id: opinionId,
          user_id: dbUser.id
        })

      if (insertError) throw insertError
      return NextResponse.json({ saved: true })
    }

  } catch (error: any) {
    console.error('Save Opinion Toggle Error:', error)
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
}


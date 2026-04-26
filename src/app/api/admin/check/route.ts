import { auth } from '@clerk/nextjs/server'
import { createAdminClient } from '@/lib/supabase/server'
import { NextResponse } from 'next/server'

export async function GET() {
  try {
    const { userId } = await auth()
    if (!userId) return NextResponse.json({ isAdmin: false })

    const supabase = await createAdminClient()

    // 1. Resolve Supabase UUID
    const { data: userRow } = await supabase
      .from('users')
      .select('id')
      .eq('clerk_id', userId)
      .single()

    if (!userRow) return NextResponse.json({ isAdmin: false })

    // 2. Check admin_accounts
    const { data: adminAccount } = await supabase
      .from('admin_accounts')
      .select('admin_level')
      .eq('user_id', userRow.id)
      .eq('is_active', true)
      .maybeSingle()

    return NextResponse.json({ 
      isAdmin: !!adminAccount,
      level: adminAccount?.admin_level || null
    })
  } catch (err) {
    console.error('[admin/check] Error:', err)
    return NextResponse.json({ isAdmin: false }, { status: 500 })
  }
}


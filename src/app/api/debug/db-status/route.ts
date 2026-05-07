import { createAdminClient } from '@/lib/supabase/server'
import { NextResponse } from 'next/server'

export async function GET() {
  const supabase = await createAdminClient()
  
  // 1. Check a few users to see their counts
  const { data: users, error: userError } = await supabase
    .from('users')
    .select('id, full_name, follower_count, active_workspace_count' as any)
    .limit(5)

  // 2. Check if the column exists by trying to select it
  // (If it fails, the column doesn't exist)
  
  return NextResponse.json({
    users,
    userError
  })
}

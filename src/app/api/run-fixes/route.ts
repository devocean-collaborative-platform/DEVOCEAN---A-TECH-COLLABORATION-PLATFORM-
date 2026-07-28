import { NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase/server'

export const dynamic = 'force-dynamic'

export async function GET() {
  const supabase = await createAdminClient() as any
  const results: Record<string, any> = {}

  // Strategy: use Supabase's .from().select() to check if columns exist
  // then use a raw query via the auth.admin approach

  // Check if tech_stack exists in user_experience
  try {
    const { data, error } = await supabase
      .from('user_experience')
      .select('tech_stack')
      .limit(1)

    if (error && error.message?.includes('column "tech_stack" does not exist')) {
      results.exp_tech_stack_exists = false
    } else {
      results.exp_tech_stack_exists = true
    }
  } catch (e: any) {
    results.exp_check = e.message
  }

  // Check if leetcode_url exists in users
  try {
    const { data, error } = await supabase
      .from('users')
      .select('leetcode_url')
      .limit(1)

    if (error && error.message?.includes('column "leetcode_url" does not exist')) {
      results.users_leetcode_exists = false
    } else {
      results.users_leetcode_exists = true
    }
  } catch (e: any) {
    results.users_check = e.message
  }

  return NextResponse.json({ results })
}

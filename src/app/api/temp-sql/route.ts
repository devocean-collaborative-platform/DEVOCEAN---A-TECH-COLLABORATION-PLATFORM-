import { NextRequest, NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase/server'

export async function POST(req: NextRequest) {
  const { sql } = await req.json()
  const supabase = await createAdminClient()
  const { data, error } = await supabase.rpc('execute_sql', { sql_query: sql })
  return NextResponse.json({ data, error })
}

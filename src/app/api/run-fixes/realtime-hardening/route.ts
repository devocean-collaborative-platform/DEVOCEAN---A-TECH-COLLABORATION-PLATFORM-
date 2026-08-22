import { createClient } from '@supabase/supabase-js'

export async function GET() {
  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://dummy.supabase.co', 
    process.env.SUPABASE_SERVICE_ROLE_KEY || 'dummy'
  )
  const { error } = await supabase.rpc('temp_execute_sql', { sql: "alter publication supabase_realtime add table pr_review_threads;" })
  console.log(error || 'done')
  return Response.json({ success: true, error })
}

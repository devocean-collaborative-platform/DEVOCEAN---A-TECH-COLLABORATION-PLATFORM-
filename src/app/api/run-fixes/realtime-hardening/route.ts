import { createClient } from '@supabase/supabase-js'

const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!)

async function main() {
  const { error } = await supabase.rpc('temp_execute_sql', { sql: "alter publication supabase_realtime add table pr_review_threads;" })
  console.log(error || 'done')
}
main()

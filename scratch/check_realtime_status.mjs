import { createClient } from '@supabase/supabase-js'

const supabaseUrl = 'https://kjqjwpuqzcqbshzyzstp.supabase.co'
const supabaseKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImtqcWp3cHVxemNxYnNoenl6c3RwIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc3NDc3MjA5MiwiZXhwIjoyMDkwMzQ4MDkyfQ.zpYeVnyTCVSEV1X-cYk-PyRgdHpPwRc0n5GA0I8QYqI'

const supabase = createClient(supabaseUrl, supabaseKey)

async function checkStatus() {
  console.log('--- Realtime Tables in Publication ---')
  const { data: pubData, error: pubErr } = await supabase.rpc('execute_sql', {
    sql_query: "SELECT tablename FROM pg_publication_tables WHERE pubname = 'supabase_realtime';"
  })
  if (pubErr) console.error('Pub Error:', pubErr)
  else console.log(pubData)

  console.log('\n--- RLS Status for notifications ---')
  const { data: rlsData, error: rlsErr } = await supabase.rpc('execute_sql', {
    sql_query: "SELECT relname, relrowsecurity FROM pg_class WHERE relname = 'notifications';"
  })
  if (rlsErr) console.error('RLS Error:', rlsErr)
  else console.log(rlsData)

  console.log('\n--- Policies for notifications ---')
  const { data: polData, error: polErr } = await supabase.rpc('execute_sql', {
    sql_query: "SELECT * FROM pg_policies WHERE tablename = 'notifications';"
  })
  if (polErr) console.error('Policy Error:', polErr)
  else console.log(polData)
}

checkStatus()

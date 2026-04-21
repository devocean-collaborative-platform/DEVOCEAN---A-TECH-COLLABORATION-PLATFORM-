import { createClient } from '@supabase/supabase-js'

const supabaseUrl = 'https://kjqjwpuqzcqbshzyzstp.supabase.co'
const supabaseKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc3NDc3MjA5MiwiZXhwIjoyMDkwMzQ4MDkyfQ.zpYeVnyTCVSEV1X-cYk-PyRgdHpPwRc0n5GA0I8QYqI'

const supabase = createClient(supabaseUrl, supabaseKey)

async function run() {
  const { data, error } = await supabase.from('collaboration_requests').select('status, id, sender_id, receiver_id')
  if (error) console.error(error)
  else console.log(data)
}
run()

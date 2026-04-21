import { createClient } from '@supabase/supabase-js'
import dotenv from 'dotenv'
import path from 'path'

dotenv.config({ path: '.env.local' })

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY

if (!supabaseUrl || !supabaseServiceKey) {
  console.error('Missing Supabase environment variables')
  process.exit(1)
}

const supabase = createClient(supabaseUrl, supabaseServiceKey)

async function checkSchema() {
  const { data, error } = await supabase
    .rpc('get_table_columns', { table_name: 'messages' })
  
  if (error) {
    // If RPC doesn't exist, try a direct query to information_schema
    const { data: cols, error: colError } = await supabase
      .from('messages')
      .select('*')
      .limit(0)
    
    if (colError) {
      console.error('Error fetching columns:', colError)
    } else {
      console.log('Columns in messages table:', Object.keys(cols?.[0] || {}))
    }
  } else {
    console.log('Columns:', data)
  }
}

checkSchema()

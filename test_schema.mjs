import fs from 'fs'
import { createClient } from '@supabase/supabase-js'

const envContent = fs.readFileSync('.env.local', 'utf8')
const envConfig = {}
envContent.split('\n').forEach(line => {
  const match = line.match(/^([^=]+)=(.*)$/)
  if (match) {
    envConfig[match[1]] = match[2].trim()
  }
})

const supabaseUrl = envConfig['NEXT_PUBLIC_SUPABASE_URL'] || 'http://127.0.0.1:54321'
const supabaseKey = envConfig['NEXT_PUBLIC_SUPABASE_ANON_KEY'] || 'dummy'

const supabase = createClient(supabaseUrl, supabaseKey)

async function test() {
  const tables = ['opinions', 'opinion_likes', 'opinion_comments', 'notifications']
  for (const table of tables) {
    const { data, error } = await supabase.from(table).select('id').limit(1)
    console.log(`Table '${table}' exists:`, !error, error?.message || '')
  }
  process.exit(0)
}

test()

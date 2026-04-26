import { createClient } from '@supabase/supabase-js'
import dotenv from 'dotenv'

dotenv.config({ path: '.env.local' })

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY

if (!supabaseUrl || !serviceRoleKey) {
  console.error("Missing credentials in .env.local")
  process.exit(1)
}

const supabase = createClient(supabaseUrl, serviceRoleKey)

async function testSupabaseUpdate() {
  console.log("Testing Supabase update for GitHub metrics...")
  
  // Get a random user to test with
  const { data: users, error: fetchError } = await supabase.from('users').select('id').limit(1)
  
  if (fetchError || !users || users.length === 0) {
    console.error("Could not find any users to test with:", fetchError)
    return
  }

  const testUserId = users[0].id
  console.log(`Testing with user ID: ${testUserId}`)

  const { error: updateError } = await supabase
    .from('users')
    .update({
      github_username: 'test-user',
      github_stars: 10,
      github_contributions: 100,
      github_verified: true,
      updated_at: new Date().toISOString()
    })
    .eq('id', testUserId);

  if (updateError) {
    console.error("FAILED to update profile in Supabase:", updateError)
  } else {
    console.log("SUCCESS: Database columns exist and update worked!")
  }
}

testSupabaseUpdate()

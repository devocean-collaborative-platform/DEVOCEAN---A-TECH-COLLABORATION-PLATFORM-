import { createClient } from '@supabase/supabase-js'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
)

async function testFetch() {
  const { data, error } = await supabase
    .from('saved_profiles')
    .select(`
      id,
      user_id,
      saved_user:users!saved_profiles_saved_id_fkey(
        id,
        full_name,
        username
      )
    `)
    .limit(1)

  if (error) {
    console.error('FETCH ERROR:', error)
  } else {
    console.log('FETCH SUCCESS:', JSON.stringify(data, null, 2))
  }
}

testFetch()

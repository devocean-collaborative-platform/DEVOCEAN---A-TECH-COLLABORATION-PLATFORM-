import { createClient } from '@supabase/supabase-js'

import dotenv from 'dotenv'
dotenv.config({ path: '.env.local' })

const supaUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
const supaKey = process.env.SUPABASE_SERVICE_ROLE_KEY!

const supabase = createClient(supaUrl, supaKey, { auth: { autoRefreshToken: false, persistSession: false }})

async function run() {
  const { data, error } = await supabase.from('subscription_plans').select('*')
  console.log('Subscription Plans:', data)
}

run()

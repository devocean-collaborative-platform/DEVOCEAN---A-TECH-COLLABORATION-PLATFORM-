import { createClient } from '@supabase/supabase-js'

import dotenv from 'dotenv'
dotenv.config({ path: '.env.local' })

const supaUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
const supaKey = process.env.SUPABASE_SERVICE_ROLE_KEY!

const supabase = createClient(supaUrl, supaKey, { auth: { autoRefreshToken: false, persistSession: false }})

async function run() {
  const { data, error } = await supabase.from('subscription_plans').update({
    name: 'pro',
    display_name: 'Pro — ₹199/month',
    price_monthly_paise: 19900
  }).eq('name', 'pro')

  if (error) {
    console.error('Update failed:', error)
  } else {
    console.log('Update success, rows affected')
  }
}

run()

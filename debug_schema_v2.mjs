import { createClient } from '@supabase/supabase-js'
import dotenv from 'dotenv'
import { join } from 'path'

dotenv.config({ path: join(process.cwd(), '.env.local') })

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY
)

async function debugSchema() {
  const { data: user } = await supabase.from('users').select('id').limit(1).single()
  if (!user) return;

  const testData = {
    tagline: 'Test Tagline',
    about: 'Test About',
    company_name: 'Test Company',
    industry: 'fintech',
    company_size: '1-10',
    location: 'Test Location',
    timezone: 'UTC',
    is_hiring: true
  }

  for (const [key, value] of Object.entries(testData)) {
    const { error } = await supabase.from('client_profiles').upsert({ 
      user_id: user.id, 
      display_name: 'Test User',
      [key]: value 
    }, { onConflict: 'user_id' })
    
    if (error) {
      console.log(`Column ${key} might not exist or has constraint: ${error.message}`);
    } else {
      console.log(`Column ${key} exists and is valid.`);
    }
  }
}
debugSchema()

import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';
dotenv.config({path: '.env.local'});

const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY);

async function main() {
  const { data, error } = await supabase.rpc('run_sql', { query: "SELECT pg_get_constraintdef(oid) FROM pg_constraint WHERE conname = 'client_profiles_company_size_check';" });
  console.log("data:", data, "error:", error);
}

main();

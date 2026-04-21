/**
 * Fix: Expand messages_link_type_check constraint
 * Runs via Supabase Management API (requires SUPABASE_ACCESS_TOKEN)
 * OR via the project's direct REST SQL endpoint with service role key
 */

const PROJECT_REF = 'kjqjwpuqzcqbshzyzstp'
const SERVICE_ROLE_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImtqcWp3cHVxemNxYnNoenl6c3RwIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc3NDc3MjA5MiwiZXhwIjoyMDkwMzQ4MDkyfQ.zpYeVnyTCVSEV1X-cYk-PyRgdHpPwRc0n5GA0I8QYqI'

const SQL = `
ALTER TABLE messages DROP CONSTRAINT IF EXISTS messages_link_type_check;
ALTER TABLE messages ADD CONSTRAINT messages_link_type_check
  CHECK (link_type IS NULL OR link_type IN (
    'github_pr', 'github_repo', 'github',
    'figma',
    'zoom', 'meet', 'teams', 'whereby',
    'loom', 'vercel',
    'youtube', 'video_call',
    'jira', 'docs', 'file',
    'meeting', 'other', 'generic'
  ));
`

// Supabase Management API endpoint for running SQL
const url = `https://api.supabase.com/v1/projects/${PROJECT_REF}/database/query`

console.log('Running SQL via Supabase Management API...')
console.log('URL:', url)

const res = await fetch(url, {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    'Authorization': `Bearer ${SERVICE_ROLE_KEY}`,
  },
  body: JSON.stringify({ query: SQL })
})

console.log('Status:', res.status)
const text = await res.text()
console.log('Response:', text)

if (res.status === 401 || res.status === 403) {
  console.log('\n⚠️  Service role key cannot call the Management API.')
  console.log('You need to run this SQL manually in the Supabase Dashboard:')
  console.log('https://supabase.com/dashboard/project/kjqjwpuqzcqbshzyzstp/sql/new')
  console.log('\nSQL to run:')
  console.log(SQL)
}

export const dynamic = 'force-dynamic'; 
import { createAdminClient } from '@/lib/supabase/server'; 
export async function GET() { 
  const admin = await createAdminClient(); 
  // Just in case it's not in the publication or not updating properly
  const { error: err1 } = await admin.rpc('temp_execute_sql', { sql: 'ALTER TABLE messages REPLICA IDENTITY FULL;' }); 
  const { error: err2 } = await admin.rpc('temp_execute_sql', { sql: 'ALTER PUBLICATION supabase_realtime ADD TABLE messages;' }); 
  return Response.json({ err1, err2 }); 
}

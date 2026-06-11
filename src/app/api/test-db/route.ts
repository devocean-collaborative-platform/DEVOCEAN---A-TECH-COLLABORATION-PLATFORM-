import { createAdminClient } from "@/lib/supabase/server";

export async function GET() {
  const client = await createAdminClient();
  const { data, error } = await client.rpc('get_columns_for_table', { table_name: 'task_comments' });
  return new Response(JSON.stringify({ data, error }), { headers: { 'content-type': 'application/json' } });
}

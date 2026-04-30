import { auth } from "@clerk/nextjs/server";
import { createAdminClient } from "@/lib/supabase/server";

export async function getServerUserRole(): Promise<'developer' | 'client' | 'admin' | null> {
  const { userId } = await auth();
  if (!userId) return null;

  const supabase = await createAdminClient();
  const { data, error } = await supabase
    .from('users')
    .select('user_role')
    .eq('clerk_id', userId)
    .single();

  if (error || !data) return null;
  return data.user_role as 'developer' | 'client' | 'admin' | null;
}

export async function getServerUserId(): Promise<string | null> {
  const { userId } = await auth();
  if (!userId) return null;

  const supabase = await createAdminClient();
  const { data, error } = await supabase
    .from('users')
    .select('id')
    .eq('clerk_id', userId)
    .single();

  if (error || !data) return null;
  return data.id;
}

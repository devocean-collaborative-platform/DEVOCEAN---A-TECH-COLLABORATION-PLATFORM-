import { auth } from "@clerk/nextjs/server";
import { createClient } from "@/lib/supabase/server";

export async function getServerUserRole(): Promise<'developer' | 'client' | 'admin' | null> {
  const { userId } = await auth();
  if (!userId) return null;

  const supabase = await createClient();
  const { data, error } = await supabase
    .from('users')
    .select('user_role')
    .eq('clerk_id', userId)
    .single();

  if (error || !data) return null;
  return data.user_role as 'developer' | 'client' | 'admin' | null;
}

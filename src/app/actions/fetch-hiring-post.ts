"use server";

import { auth } from "@clerk/nextjs/server";
import { createAdminClient } from "@/lib/supabase/server";
import { getServerUserId, getServerUserRole } from "@/lib/auth-utils";

export async function fetchHiringPostForUser(postId: string) {
  const { userId: clerkId } = await auth();
  const dbUserId = await getServerUserId();
  const role = await getServerUserRole();

  const supabase = await createAdminClient();
  const { data, error } = await supabase.from('hiring_posts').select('*').eq('id', postId).single();

  if (error || !data) return { error: "Post not found" };

  // Access control
  let allowed = false;

  // 1. Open posts are visible to all authenticated users
  if (data.status === 'open') {
    allowed = true;
  }
  // 2. Owner can see their own post always
  else if (data.client_id === dbUserId || data.client_id === clerkId) {
    allowed = true;
  }
  // 3. Admins can see everything
  else if (role === 'admin') {
    allowed = true;
  }
  // 4. Developers can see approved and expired posts
  else if (role === 'developer' && ['approved', 'expired'].includes(data.status)) {
    allowed = true;
  }

  if (!allowed) {
    return { error: "Unauthorized or Post Not Found" };
  }

  return { data };
}

import { createAdminClient } from "@/lib/supabase/server";
import { NextResponse } from "next/server";
import { auth } from "@clerk/nextjs/server";
import { getServerUserId } from "@/lib/auth-utils";

export async function GET() {
  try {
    const { userId: clerkId } = await auth();
    if (!clerkId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const dbUserId = await getServerUserId();
    if (!dbUserId) {
      return NextResponse.json({ data: [] });
    }

    const adminClient = await createAdminClient();

    // Fetch hiring posts for this client using Supabase UUID
    const { data, error } = await adminClient
      .from('hiring_posts')
      .select('*')
      .eq('client_id', dbUserId)
      .order('created_at', { ascending: false });

    if (error) {
      console.error('[HiringPostsAPI] Database error:', error);
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ data });
  } catch (err: any) {
    console.error('[HiringPostsAPI] Internal error:', err);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}

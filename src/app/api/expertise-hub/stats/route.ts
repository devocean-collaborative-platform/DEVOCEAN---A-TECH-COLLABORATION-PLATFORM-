import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const adminClient = await createAdminClient();

    // Fetch total active posts
    const { count: postsCount, error: postsError } = await (adminClient as any)
      .from('expertise_hub_posts')
      .select('*', { count: 'exact', head: true })
      .eq('status', 'active');

    if (postsError) throw postsError;

    // Fetch total open roles
    const { count: rolesCount, error: rolesError } = await (adminClient as any)
      .from('expertise_hub_roles')
      .select('*', { count: 'exact', head: true })
      .eq('status', 'open');

    if (rolesError) throw rolesError;

    // We can randomize developers browsing for now or return a hardcoded high number if requested.
    // For realism without full presence tracking:
    const developersBrowsing = Math.floor(Math.random() * 50) + 120; 

    return NextResponse.json({
      activeBuilds: postsCount || 0,
      openRoles: rolesCount || 0,
      developersBrowsing,
    }, { status: 200 });
  } catch (err: any) {
    console.error('[hub/stats] Error:', err);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

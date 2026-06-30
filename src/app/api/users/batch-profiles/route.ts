import { createAdminClient } from '@/lib/supabase/server';
import { getCachedData } from '@/lib/redis';
import { NextRequest, NextResponse } from 'next/server';

// Cache TTL: 5 minutes — user profiles (name, avatar) change rarely
const PROFILE_CACHE_TTL = 300

export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const ids = searchParams.get('ids');
    
    if (!ids) {
      return NextResponse.json({ profiles: [], users: [] });
    }
    
    // Sort IDs so the same set of users always maps to the same cache key
    const idList = ids.split(',').filter(id => id.trim() !== '').sort();
    
    if (idList.length === 0) {
      return NextResponse.json({ profiles: [], users: [] });
    }

    const cacheKey = `batch-profiles:${idList.join(',')}`

    const result = await getCachedData(
      cacheKey,
      async () => {
        const supabase = await createAdminClient();

        const [profilesRes, usersRes] = await Promise.all([
          supabase
            .from('client_profiles')
            .select(`
              user_id,
              display_name,
              avatar_url,
              is_verified,
              company_name,
              avg_developer_rating,
              total_completed
            `)
            .in('user_id', idList),
          supabase
            .from('users')
            .select('id, full_name, username, avatar_url, is_verified, email')
            .in('id', idList)
        ]);

        return {
          profiles: profilesRes.data || [],
          users: usersRes.data || []
        }
      },
      PROFILE_CACHE_TTL
    )

    return NextResponse.json(result);
  } catch (error) {
    console.error("Batch fetch error:", error);
    return NextResponse.json({ profiles: [], users: [] }, { status: 500 });
  }
}

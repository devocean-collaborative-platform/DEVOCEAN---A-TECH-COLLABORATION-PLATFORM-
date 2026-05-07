import { createAdminClient } from '@/lib/supabase/server';
import { NextRequest, NextResponse } from 'next/server';

export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const ids = searchParams.get('ids');
    
    if (!ids) {
      return NextResponse.json({ profiles: [], users: [] });
    }
    
    const idList = ids.split(',').filter(id => id.trim() !== '');
    
    if (idList.length === 0) {
      return NextResponse.json({ profiles: [], users: [] });
    }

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
    
    return NextResponse.json({
      profiles: profilesRes.data || [],
      users: usersRes.data || []
    });
  } catch (error) {
    console.error("Batch fetch error:", error);
    return NextResponse.json({ profiles: [], users: [] }, { status: 500 });
  }
}

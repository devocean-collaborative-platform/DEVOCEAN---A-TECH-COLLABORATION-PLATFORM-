import { NextResponse } from 'next/server'
import { auth } from '@clerk/nextjs/server'
import { createAdminClient } from '@/lib/supabase/server'
import { invalidateCacheByPrefix } from '@/lib/redis'
import { checkOnboarding } from '@/lib/auth'

export async function PUT(req: Request, { params }: { params: Promise<{ opinionId: string }> }) {
  try {
    const { userId } = await auth()
    if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

    const onboardingResp = await checkOnboarding(userId)
    if (onboardingResp) return onboardingResp

    const resolvedParams = await params
    const opinionId = resolvedParams.opinionId

    const bodyData = await req.json()
    const { title, body, category, hashtags = [], link_urls = [], image_urls = [] } = bodyData

    if (!body || body.length < 20 || body.length > 3000) {
       return NextResponse.json({ error: 'Body must be exactly between 20 and 3000 characters' }, { status: 400 })
    }

    const supabase = await createAdminClient()
    const { data: dbUser } = await supabase
      .from('users')
      .select('id, is_suspended, is_banned')
      .eq('clerk_id', userId)
      .single()
      
    if (!dbUser) return NextResponse.json({ error: 'User not found' }, { status: 404 })

    if (!!dbUser.is_suspended || !!dbUser.is_banned) {
      return NextResponse.json({ 
        error: 'Action restricted. Your account is currently suspended or banned.',
        code: 'USER_RESTRICTED'
      }, { status: 403 })
    }

    // Check ownership
    const { data: existingOpinion } = await supabase.from('opinions').select('user_id').eq('id', opinionId).single()
    if (!existingOpinion || existingOpinion.user_id !== dbUser.id) {
        return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    }

    // Update opinion
    const { data: opinion, error: opError } = await supabase.from('opinions').update({
      title: title || null,
      body,
      category: category || null,
      link_urls: link_urls.length ? link_urls : null,
      image_urls: image_urls.length ? image_urls : null
    }).eq('id', opinionId).select().single()

    if (opError) throw opError

    // Handle hashtags (delete old, insert new)
    await supabase.from('opinion_hashtags').delete().eq('opinion_id', opinionId)
    
    if (hashtags.length > 0) {
       const tagInserts = hashtags.map((tag: string) => ({
         opinion_id: opinion.id,
         hashtag: tag.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 50)
       })).filter((t: any) => t.hashtag.length >= 2)

       if (tagInserts.length > 0) {
         await supabase.from('opinion_hashtags').insert(tagInserts)
       }
    }

    // Invalidate opinions feed cache
    await invalidateCacheByPrefix('opinions:feed:')

    return NextResponse.json(opinion)
    
  } catch (error: any) {
    console.error('Opinions PUT Error:', error)
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
}

import { NextResponse } from 'next/server'
import { auth } from '@clerk/nextjs/server'
import { createAdminClient } from '@/lib/supabase/server'
import { z } from 'zod'

const feedbackSchema = z.object({
  type: z.enum(['feedback', 'report']),
  message: z.string().min(10, 'Message must be at least 10 characters').max(600, 'Message limit is 600 characters'),
  attachment_url: z.string().url().nullable().optional().or(z.literal('')),
})

export async function POST(req: Request) {
  try {
    const { userId } = await auth()
    if (!userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const body = await req.json()
    const result = feedbackSchema.safeParse(body)
    
    if (!result.success) {
      return NextResponse.json({ error: result.error.issues[0].message }, { status: 400 })
    }

    const { type, message, attachment_url } = result.data

    const supabase = await createAdminClient()

    // 1. Resolve Clerk ID to Supabase internal UUID
    const { data: userRecord, error: userError } = await supabase
      .from('users')
      .select('id')
      .eq('clerk_id', userId)
      .single()

    if (userError || !userRecord) {
      return NextResponse.json({ error: 'User mapping not found' }, { status: 400 })
    }

    const supabaseUserId = userRecord.id

    // Rate Limiting Check: 1 per 24 hours
    const { data: recentFeedback, error: rateLimitError } = await (supabase as any)
      .from('platform_feedback')
      .select('created_at')
      .eq('user_id', supabaseUserId)
      .gte('created_at', new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString())
      .limit(1)

    if (rateLimitError) {
      throw rateLimitError
    }

    if (recentFeedback && recentFeedback.length > 0) {
      return NextResponse.json({ 
        error: 'You can submit feedback/issue once per day.',
        rateLimited: true
      }, { status: 429 })
    }

    // Insert the new feedback
    const { error: insertError } = await (supabase as any)
      .from('platform_feedback')
      .insert({
        user_id: supabaseUserId,
        type,
        message,
        attachment_url: attachment_url || null,
        status: 'new'
      })

    if (insertError) {
      throw insertError
    }

    return NextResponse.json({ success: true })
  } catch (error: any) {
    console.error('Feedback submission error:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}


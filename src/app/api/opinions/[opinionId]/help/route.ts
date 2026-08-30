import { NextResponse } from 'next/server'
import { auth } from '@clerk/nextjs/server'
import { createAdminClient } from '@/lib/supabase/server'
import { invalidateCacheByPrefix } from '@/lib/redis'

export async function POST(req: Request, { params }: { params: Promise<{ opinionId: string }> }) {
  try {
    const { userId: clerkId } = await auth()
    if (!clerkId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

    const { opinionId } = await params
    if (!opinionId) return NextResponse.json({ error: 'Opinion ID required' }, { status: 400 })

    const supabase = await createAdminClient()
    
    // Resolve user (helper)
    const { data: dbUser } = await supabase
      .from('users')
      .select('id, full_name, username')
      .eq('clerk_id', clerkId)
      .single()
    if (!dbUser) return NextResponse.json({ error: 'User not found' }, { status: 404 })

    // Check if help already offered
    const { data: existingHelp } = await supabase
      .from('signal_helpers')
      .select('id')
      .eq('opinion_id', opinionId)
      .eq('user_id', dbUser.id)
      .maybeSingle()

    if (existingHelp) {
      // Toggle off (remove)
      await supabase.from('signal_helpers').delete().eq('id', existingHelp.id)
      await invalidateCacheByPrefix('opinions:feed:')
      return NextResponse.json({ user_offered_help: false })
    } else {
      // Toggle on (insert)
      await supabase.from('signal_helpers').insert({
        opinion_id: opinionId,
        user_id: dbUser.id
      })
      await invalidateCacheByPrefix('opinions:feed:')

      // --- EMAIL NOTIFICATION (Event 5: I Can Help) ---
      try {
        const { data: post } = await supabase
          .from('opinions')
          .select('user_id, title, users!user_id(email, email_notifications, full_name)')
          .eq('id', opinionId)
          .single()

        const postOwner = post ? (post as any).users : null
        if (post && postOwner && postOwner.email && postOwner.email_notifications !== false && post.user_id !== dbUser.id) {
          const { getHelpOfferEmailHtml, sendEmail } = await import('@/lib/email/resend')
          const { shouldSendEmailNotification } = await import('@/lib/email/rate-limit')

          // Rate limit: 1 "help offer" email per 60 minutes per post owner
          const canSend = await shouldSendEmailNotification(post.user_id, 'help_' + opinionId, 60)
          if (canSend) {
            const profileUrl = (process.env.NEXT_PUBLIC_APP_URL || 'https://devocean.com') + '/profile/' + dbUser.id
            const html = getHelpOfferEmailHtml(
              dbUser.full_name ?? dbUser.username ?? 'A developer',
              (post as any).title || 'your build post',
              profileUrl
            )
            sendEmail({
              to: postOwner.email,
              subject: (dbUser.full_name ?? 'A developer') + ' can help with your build post!',
              html
            }).catch(console.error)
          }
        }
      } catch (emailErr) {
        console.error('Signal Help email notification error:', emailErr)
      }

      return NextResponse.json({ user_offered_help: true })
    }
  } catch (error: any) {
    console.error('Signal Help POST Error:', error)
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
}
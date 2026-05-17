import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { auth } from '@clerk/nextjs/server'
import { checkAccountStatus } from '@/lib/auth'

export async function GET(
  req: Request,
  { params }: { params: Promise<{ userId: string }> }
) {
  try {
    const { userId } = await params
    const supabase = await createClient()

    // Get current visitor's Supabase ID
    let currentUserId: string | undefined = undefined
    const { userId: clerkId } = await auth()
    if (clerkId) {
      const { data: me } = await supabase
        .from('users')
        .select('id')
        .eq('clerk_id', clerkId)
        .single()
      if (me) currentUserId = me.id
    }

    // Fetch all ratings for the user
    const { data: ratings, error } = await supabase
      .from('user_ratings' as any)
      .select('*')
      .eq('ratee_id', userId)

    if (error) {
       // if the table doesn't exist yet, we don't want to crash 500, just return 404 or empty
       if (error.code === '42P01') {
         return NextResponse.json({ averages: {}, myRating: null, total: 0 })
       }
       throw error
    }

    if (!ratings || ratings.length === 0) {
      return NextResponse.json({ averages: {}, myRating: null, total: 0 })
    }

    // Calculate averages
    const total = ratings.length
    const sums = {
      communication: 0,
      reliability: 0,
      technical_skill: 0,
      team_work: 0,
      transparency: 0
    }

    let myRating = null

    ratings.forEach((r: any) => {
      sums.communication += r.communication
      sums.reliability += r.reliability
      sums.technical_skill += r.technical_skill
      sums.team_work += r.team_work
      sums.transparency += r.transparency

      if (currentUserId && r.rater_id === currentUserId) {
        myRating = r
      }
    })

    const averages = {
      communication: sums.communication / total,
      reliability: sums.reliability / total,
      technical_skill: sums.technical_skill / total,
      team_work: sums.team_work / total,
      transparency: sums.transparency / total
    }

    return NextResponse.json({ averages, myRating, total })
  } catch (error: any) {
    console.error('Error fetching ratings:', error)
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
}

export async function POST(
  req: Request,
  { params }: { params: Promise<{ userId: string }> }
) {
  try {
    const { userId } = await params
    const supabase = await createClient()
    const { userId: clerkId } = await auth()

    if (!clerkId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    // Enforce account security verification for ban/suspension
    const accountStatusResponse = await checkAccountStatus(clerkId)
    if (accountStatusResponse) return accountStatusResponse

    const { data: me } = await supabase
      .from('users')
      .select('id')
      .eq('clerk_id', clerkId)
      .single()

    if (!me || me.id === userId) {
      return NextResponse.json({ error: 'Cannot rate yourself' }, { status: 400 })
    }

    const body = await req.json()
    const { communication, reliability, technical_skill, team_work, transparency } = body

    if (!communication || !reliability || !technical_skill || !team_work || !transparency) {
      return NextResponse.json({ error: 'Missing rating dimensions' }, { status: 400 })
    }

    // Upsert the rating
    const { data: rating, error } = await supabase
      .from('user_ratings' as any)
      .upsert({
        ratee_id: userId,
        rater_id: me.id,
        communication,
        reliability,
        technical_skill,
        team_work,
        transparency,
        updated_at: new Date().toISOString()
      } as any, { onConflict: 'ratee_id, rater_id' })
      .select()
      .single()

    if (error) throw error

    return NextResponse.json({ success: true, rating })
  } catch (error: any) {
    console.error('Error saving rating:', error)
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
}

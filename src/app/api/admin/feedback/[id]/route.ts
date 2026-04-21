import { NextRequest, NextResponse } from 'next/server'
import { requireAdmin, handleAdminError, getAdminSupabase } from '@/lib/admin/requireAdmin'
import { revalidatePath } from 'next/cache'

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    await requireAdmin()
    const supabase = await getAdminSupabase()
    
    // We must await params if it's treated as a Promise in Next 15 Dynamic APIs
    const id = (await params).id

    const { error } = await (supabase as any)
      .from('platform_feedback')
      .update({ status: 'reviewed' })
      .eq('id', id)

    if (error) throw error

    // Invalidate dashboard and feedback list caches
    revalidatePath('/admin')
    revalidatePath('/admin/feedback')

    return NextResponse.json({ success: true })
  } catch (err) {
    return handleAdminError(err)
  }
}

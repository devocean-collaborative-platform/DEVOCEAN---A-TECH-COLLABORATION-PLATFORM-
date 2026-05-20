import { headers } from 'next/headers'
import { NextResponse } from 'next/server'
import { Webhook } from 'svix'
import { createAdminClient } from '@/lib/supabase/server'
import { safeRelinkClerkId } from '@/lib/auth-relink'

// Clerk webhook event types we handle
type ClerkUserCreatedEvent = {
  type: 'user.created'
  data: {
    id: string
    email_addresses: { email_address: string; id: string }[]
    primary_email_address_id: string
    first_name: string | null
    last_name: string | null
    username: string | null
    image_url: string
  }
}

type ClerkUserUpdatedEvent = {
  type: 'user.updated'
  data: {
    id: string
    email_addresses: { email_address: string; id: string }[]
    primary_email_address_id: string
    first_name: string | null
    last_name: string | null
    username: string | null
    image_url: string
  }
}

type ClerkUserDeletedEvent = {
  type: 'user.deleted'
  data: {
    id: string
    deleted: boolean
  }
}

type ClerkWebhookEvent =
  | ClerkUserCreatedEvent
  | ClerkUserUpdatedEvent
  | ClerkUserDeletedEvent

// ─────────────────────────────────────────────────────────────────────────────

export async function POST(request: Request) {
  // 1. Verify Svix signature
  const webhookSecret = process.env.WEBHOOK_SECRET
  if (!webhookSecret) {
    console.error('[webhook] WEBHOOK_SECRET is not set')
    return NextResponse.json({ error: 'Server misconfiguration' }, { status: 500 })
  }

  const headerPayload = await headers()
  const svixId        = headerPayload.get('svix-id')
  const svixTimestamp = headerPayload.get('svix-timestamp')
  const svixSignature = headerPayload.get('svix-signature')

  if (!svixId || !svixTimestamp || !svixSignature) {
    return NextResponse.json({ error: 'Missing svix headers' }, { status: 400 })
  }

  const body = await request.text()

  let event: ClerkWebhookEvent
  try {
    const wh = new Webhook(webhookSecret)
    event = wh.verify(body, {
      'svix-id':        svixId,
      'svix-timestamp': svixTimestamp,
      'svix-signature': svixSignature,
    }) as ClerkWebhookEvent
  } catch (err) {
    console.error('[webhook] Svix signature verification failed:', err)
    return NextResponse.json({ error: 'Invalid signature' }, { status: 400 })
  }

  // 2. Service role client — bypasses RLS for trusted server writes
  const supabase = await createAdminClient()

  // ─── user.created ───────────────────────────────────────────────────────────
  if (event.type === 'user.created') {
    const { data } = event

    const primaryEmail = data.email_addresses.find(
      (e) => e.id === data.primary_email_address_id
    )?.email_address ?? ''

    const fullName = [data.first_name, data.last_name]
      .filter(Boolean)
      .join(' ')
      .trim() || 'DEVOCEAN User'

    // Generate a unique username from Clerk username or name fallback
    const baseUsername = (
      data.username ??
      fullName.toLowerCase().replace(/\s+/g, '_').replace(/[^a-z0-9_-]/g, '')
    ).slice(0, 28)

    // Append short random suffix to avoid collisions
    const username = `${baseUsername}_${Math.random().toString(36).slice(2, 6)}`

    // INSERT user row
    let newUser = null
    let userError = null

    const { data: insertedUser, error: insertError } = await supabase
      .from('users')
      .insert({
        clerk_id:   data.id,
        full_name:  fullName,
        username,
        email:      primaryEmail,
        avatar_url: data.image_url || null,
      })
      .select('id')
      .maybeSingle()

    newUser = insertedUser
    userError = insertError

    // If it failed (possibly because of a duplicate email from an old deleted Clerk account),
    // we can attempt to resolve the existing user by email and relink their clerk_id.
    if (userError || !newUser) {
      if (primaryEmail) {
        console.log(`[webhook] user.created — Insert failed or returned no row, checking for duplicate email: ${primaryEmail}`);
        const { data: existingUser, error: emailLookupError } = await supabase
          .from('users')
          .select('id, clerk_id')
          .eq('email', primaryEmail)
          .maybeSingle();

        if (existingUser) {
          console.log(`[webhook] user.created — Found existing user with email: ${existingUser.id}. Relinking clerk_id from ${existingUser.clerk_id} to: ${data.id}`);
          const { success, error: relinkErr } = await safeRelinkClerkId(
            supabase,
            existingUser.id,
            existingUser.clerk_id,
            data.id
          );

          if (success) {
            newUser = { id: existingUser.id };
            userError = null;
            console.log(`[webhook] user.created — Successfully relinked clerk_id for user: ${newUser.id}`);
          } else {
            console.error('[webhook] user.created — Failed to update clerk_id for duplicate email:', relinkErr);
          }
        }
      }
    }

    if (userError || !newUser) {
      console.error('[webhook] user.created — INSERT users failed:', userError)
      return NextResponse.json({ error: 'DB insert failed' }, { status: 500 })
    }

    // INSERT platform_settings row (one per user)
    const { error: settingsError } = await supabase
      .from('platform_settings')
      .insert({ user_id: newUser.id })

    if (settingsError) {
      // Non-fatal — trigger also auto-creates this row, so log and continue
      console.warn('[webhook] user.created — INSERT platform_settings failed:', settingsError)
    }

    console.log(`[webhook] user.created → users row created (id: ${newUser.id})`)
    return NextResponse.json({ ok: true, userId: newUser.id }, { status: 201 })
  }

  // ─── user.updated ───────────────────────────────────────────────────────────
  if (event.type === 'user.updated') {
    const { data } = event

    const primaryEmail = data.email_addresses.find(
      (e) => e.id === data.primary_email_address_id
    )?.email_address ?? undefined

    const fullName = [data.first_name, data.last_name]
      .filter(Boolean)
      .join(' ')
      .trim() || undefined

    const { error } = await supabase
      .from('users')
      .update({
        ...(fullName        && { full_name: fullName }),
        ...(primaryEmail    && { email: primaryEmail }),
        ...(data.image_url  && { avatar_url: data.image_url }),
        // username changes in Clerk propagate too
        ...(data.username   && { username: data.username }),
      })
      .eq('clerk_id', data.id)

    if (error) {
      console.error('[webhook] user.updated — UPDATE users failed:', error)
      return NextResponse.json({ error: 'DB update failed' }, { status: 500 })
    }

    console.log(`[webhook] user.updated → users row updated (clerk_id: ${data.id})`)
    return NextResponse.json({ ok: true }, { status: 200 })
  }

  // ─── user.deleted ───────────────────────────────────────────────────────────
  if (event.type === 'user.deleted') {
    const { data } = event

    // HARD DELETE — Removes the user and all cascading data (profiles, projects, posts, etc.)
    const { error } = await supabase
      .from('users')
      .delete()
      .eq('clerk_id', data.id)

    if (error) {
      console.error('[webhook] user.deleted — DELETE users failed:', error)
      return NextResponse.json({ error: 'DB delete failed' }, { status: 500 })
    }

    console.log(`[webhook] user.deleted → HARD DELETED (clerk_id: ${data.id})`)
    return NextResponse.json({ ok: true }, { status: 200 })
  }

  // Unhandled event type — acknowledge receipt
  return NextResponse.json({ ok: true, skipped: true }, { status: 200 })
}


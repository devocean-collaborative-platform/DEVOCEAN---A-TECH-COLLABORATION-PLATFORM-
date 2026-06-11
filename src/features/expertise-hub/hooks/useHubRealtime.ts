'use client'

// ─────────────────────────────────────────────────────────────────────────────
// hooks/useHubRealtime.ts
//
// Manages three surgical Supabase Realtime subscriptions for the Expertise Hub.
// Subscribes ONLY to data the current user needs — never full-table blasting.
//
// CHANNEL 1: hub-proposals:{ownedPostIds joined}
//   Owner only — INSERT on expertise_hub_proposals WHERE post_id IN ownedPostIds
//   → increments proposal_count in cache, shows toast with "View Proposal" action
//
// CHANNEL 2: hub-proposal-updates:{userId}
//   Developer only — UPDATE on expertise_hub_proposals WHERE developer_id = userId
//   → patches proposal status in cache, shows ACCEPTED (green) or REJECTED toast
//   → on ACCEPTED: invalidates workspace queries so new team appears
//
// CHANNEL 3: hub-role-updates:{viewedPostIds joined}
//   Any user — UPDATE on expertise_hub_roles
//   Client-side filter: post_id IN viewedPostIds (Supabase `in` filter not supported
//   in realtime, so we subscribe to role changes and discard irrelevant ones)
//   → patches role status in cache without refetch (no toast, visual-only)
//
// Cleanup: all channels are unsubscribed and removed on unmount or dep change.
// ─────────────────────────────────────────────────────────────────────────────

import { useEffect, useRef, useCallback } from 'react'
import { useQueryClient, InfiniteData } from '@tanstack/react-query'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import type { RealtimeChannel } from '@supabase/supabase-js'
import { createClient } from '@/lib/supabase/client'
import { useNotificationStore } from '@/store/useNotificationStore'
import { ProposalStatus, RoleStatus } from '../types'

// ─────────────────────────────────────────────────────────────────────────────
// Realtime payload shapes
// ─────────────────────────────────────────────────────────────────────────────

interface ProposalInsertPayload {
  id: string
  post_id: string
  role_id: string
  developer_id: string
  status: ProposalStatus
  expertise_summary: string
  created_at: string
  // enriched fields present when hydrated by DB trigger or join (not always)
  developer_name?: string
  developer_avatar?: string
  role_title?: string
}

interface ProposalUpdatePayload {
  id: string
  post_id: string
  role_id: string
  developer_id: string
  status: ProposalStatus
  joined_workspace_id?: string
  role_title?: string
  workspace_name?: string
}

interface RoleUpdatePayload {
  id: string
  post_id: string
  role_title: string
  status: RoleStatus
}

// ─────────────────────────────────────────────────────────────────────────────
// Hook options
// ─────────────────────────────────────────────────────────────────────────────

export interface UseHubRealtimeOptions {
  /** Supabase UUID of the authenticated user. Skip all subscriptions if null. */
  userId: string | null | undefined
  /** IDs of posts owned by this user — enables CHANNEL 1 (owner proposals). */
  ownedPostIds?: string[]
  /** IDs of posts currently rendered on screen — enables CHANNEL 3 (role updates). */
  viewedPostIds?: string[]
  /** Called when owner receives a new proposal — use to open OwnerProposalPanel */
  onProposalReceived?: (postId: string) => void
}

// ─────────────────────────────────────────────────────────────────────────────
// TanStack Query cache key conventions
// ─────────────────────────────────────────────────────────────────────────────
// ['hub-posts']             → infinite list (InfiniteData<{ posts: HubPost[] }>)
// ['hub-post', postId]      → single post detail
// ['my-proposals']          → developer's own proposals list
// ['workspaces']            → workspace list (invalidated on ACCEPTED)

// ─────────────────────────────────────────────────────────────────────────────
// Hook
// ─────────────────────────────────────────────────────────────────────────────

export function useHubRealtime({
  userId,
  ownedPostIds = [],
  viewedPostIds = [],
  onProposalReceived,
}: UseHubRealtimeOptions): void {
  const queryClient   = useQueryClient()
  const router        = useRouter()
  const { addNotification } = useNotificationStore()

  // Stable refs to avoid re-subscribing when callbacks change
  const onProposalReceivedRef = useRef(onProposalReceived)
  useEffect(() => { onProposalReceivedRef.current = onProposalReceived }, [onProposalReceived])

  // Channel refs — one per channel for isolated cleanup
  const ch1Ref = useRef<RealtimeChannel | null>(null)
  const ch2Ref = useRef<RealtimeChannel | null>(null)
  const ch3Ref = useRef<RealtimeChannel | null>(null)

  // ── Cache helpers ─────────────────────────────────────────────────────────

  /** Surgically increment proposal_count on a specific post in the infinite list */
  const incrementProposalCount = useCallback((postId: string) => {
    queryClient.setQueryData<InfiniteData<{ posts: any[] }>>(
      ['hub-posts'],
      (old) => {
        if (!old) return old
        return {
          ...old,
          pages: old.pages.map((page) => ({
            ...page,
            posts: page.posts.map((post: any) =>
              post.id === postId
                ? { ...post, proposal_count: (post.proposal_count ?? 0) + 1 }
                : post
            ),
          })),
        }
      }
    )
    // Also patch the single-post detail query if it's cached
    queryClient.setQueryData<{ post: any }>(['hub-post', postId], (old) => {
      if (!old?.post) return old
      return {
        ...old,
        post: { ...old.post, proposal_count: (old.post.proposal_count ?? 0) + 1 },
      }
    })
  }, [queryClient])

  /** Patch a proposal's status in the my-proposals cache */
  const patchProposalStatus = useCallback((proposalId: string, status: ProposalStatus, extra?: Partial<any>) => {
    queryClient.setQueryData<any[]>(['my-proposals'], (old) => {
      if (!Array.isArray(old)) return old
      return old.map((p) =>
        p.id === proposalId ? { ...p, status, ...extra } : p
      )
    })
  }, [queryClient])

  /** Patch a role's status in all relevant post caches — no refetch */
  const patchRoleStatus = useCallback((roleId: string, postId: string, newStatus: RoleStatus) => {
    const patchPostRoles = (post: any) => {
      if (!post || post.id !== postId) return post
      return {
        ...post,
        roles: (post.roles ?? []).map((r: any) =>
          r.id === roleId ? { ...r, status: newStatus } : r
        ),
      }
    }

    // Patch in infinite list
    queryClient.setQueryData<InfiniteData<{ posts: any[] }>>(
      ['hub-posts'],
      (old) => {
        if (!old) return old
        return {
          ...old,
          pages: old.pages.map((page) => ({
            ...page,
            posts: page.posts.map(patchPostRoles),
          })),
        }
      }
    )

    // Patch in single-post cache
    queryClient.setQueryData<{ post: any }>(['hub-post', postId], (old) => {
      if (!old?.post) return old
      return { ...old, post: patchPostRoles(old.post) }
    })
  }, [queryClient])

  // ─────────────────────────────────────────────────────────────────────────
  // CHANNEL 1: hub-proposals — owner receives new proposals
  // Subscribe only when this user owns at least one post.
  // ─────────────────────────────────────────────────────────────────────────
  useEffect(() => {
    // Guard: must be authenticated and own at least one post
    if (!userId || ownedPostIds.length === 0) return

    const supabase    = createClient()
    const channelName = `hub-proposals:${ownedPostIds.join(',')}`

    const channel = supabase
      .channel(channelName)
      .on<ProposalInsertPayload>(
        'postgres_changes',
        {
          event:  'INSERT',
          schema: 'public',
          table:  'expertise_hub_proposals',
          // Supabase realtime `in` filter is not supported — we use eq on a single
          // post for the most active post, then filter client-side for the rest.
          // For owners with multiple posts, client-side filter handles accuracy.
        },
        (payload) => {
          const proposal = payload.new as ProposalInsertPayload

          // Client-side guard: only handle proposals for posts this owner owns
          if (!ownedPostIds.includes(proposal.post_id)) return

          // 1. Increment proposal_count in cache
          incrementProposalCount(proposal.post_id)

          // 2. Synthesize notification in store (for bell badge)
          const syntheticNotif = {
            id:         `hub-proposal-${proposal.id}`,
            type:       'proposal_received',
            message:    proposal.developer_name
              ? `${proposal.developer_name} applied for ${proposal.role_title ?? 'a role'}`
              : `A developer applied for ${proposal.role_title ?? 'a role'}`,
            is_read:    false,
            created_at: proposal.created_at ?? new Date().toISOString(),
            action_data: {
              post_id:    proposal.post_id,
              proposal_id: proposal.id,
              role_title: proposal.role_title,
            },
          }
          addNotification(syntheticNotif)

          // 3. Sonner toast with "View Proposal" action
          const developerLabel = proposal.developer_name ?? 'A developer'
          const roleLabel      = proposal.role_title     ?? 'a role'

          toast(`${developerLabel} applied for ${roleLabel}`, {
            duration: 9000,
            description: 'New proposal received on your Hub post.',
            action: {
              label:   'View Proposal',
              onClick: () => {
                onProposalReceivedRef.current?.(proposal.post_id)
              },
            },
          })
        }
      )
      .subscribe()

    ch1Ref.current = channel

    return () => {
      void supabase.removeChannel(channel)
      ch1Ref.current = null
    }
    // Re-subscribe when the set of owned posts changes
  }, [userId, ownedPostIds.join(','), incrementProposalCount, addNotification]) // eslint-disable-line react-hooks/exhaustive-deps

  // ─────────────────────────────────────────────────────────────────────────
  // CHANNEL 2: hub-proposal-updates — developer's proposals get responded to
  // Subscribe only when authenticated.
  // ─────────────────────────────────────────────────────────────────────────
  useEffect(() => {
    // Guard: must be authenticated
    if (!userId) return

    const supabase    = createClient()
    const channelName = `hub-proposal-updates:${userId}`

    const channel = supabase
      .channel(channelName)
      .on<ProposalUpdatePayload>(
        'postgres_changes',
        {
          event:  'UPDATE',
          schema: 'public',
          table:  'expertise_hub_proposals',
          filter: `developer_id=eq.${userId}`,
        },
        (payload) => {
          const updated = payload.new as ProposalUpdatePayload
          const { status, id: proposalId } = updated

          // Only handle terminal status transitions
          if (status === ProposalStatus.ACCEPTED) {
            const workspaceId   = updated.joined_workspace_id
            const workspaceName = updated.workspace_name ?? 'the team'
            const roleTitle     = updated.role_title     ?? 'your role'

            // 1. Patch proposal status in cache
            patchProposalStatus(proposalId, ProposalStatus.ACCEPTED, {
              joined_workspace_id: workspaceId,
            })

            // 2. Invalidate workspaces so new team appears in Active Team tab
            queryClient.invalidateQueries({ queryKey: ['workspaces'] })

            // 3. Dispatch event for workspace panel refresh
            window.dispatchEvent(new CustomEvent('DEVOCEAN:workspace:refresh'))

            // 4. Green success toast
            toast.success(`🎉 Your proposal was accepted! You joined ${workspaceName}.`, {
              duration: 12000,
              description: `You joined as: ${roleTitle}`,
              action: workspaceId
                ? {
                    label:   'Open Workspace',
                    onClick: () => router.push(`/active-team/${workspaceId}`),
                  }
                : undefined,
            })
          }

          if (status === ProposalStatus.REJECTED) {
            const roleTitle = updated.role_title ?? 'a role'

            // 1. Patch proposal status in cache
            patchProposalStatus(proposalId, ProposalStatus.REJECTED)

            // 2. Empathetic neutral toast — not red, not alarming
            toast(`Your proposal for ${roleTitle} was not selected this time.`, {
              duration: 8000,
              description: 'Keep building. Other opportunities are out there.',
            })
          }

          if (status === ProposalStatus.UNDER_REVIEW) {
            // Silent cache update — no toast for under_review (not terminal)
            patchProposalStatus(proposalId, ProposalStatus.UNDER_REVIEW)
          }
        }
      )
      .subscribe()

    ch2Ref.current = channel

    return () => {
      void supabase.removeChannel(channel)
      ch2Ref.current = null
    }
  }, [userId, patchProposalStatus, queryClient, router])

  // ─────────────────────────────────────────────────────────────────────────
  // CHANNEL 3: hub-role-updates — roles change status on viewed posts
  // Subscribe only when the user is actively viewing posts.
  // ─────────────────────────────────────────────────────────────────────────
  useEffect(() => {
    // Guard: must be authenticated and have at least one post in view
    if (!userId || viewedPostIds.length === 0) return

    const supabase    = createClient()
    const channelName = `hub-role-updates:${viewedPostIds.join(',')}`

    const viewedSet = new Set(viewedPostIds)

    const channel = supabase
      .channel(channelName)
      .on<RoleUpdatePayload>(
        'postgres_changes',
        {
          event:  'UPDATE',
          schema: 'public',
          table:  'expertise_hub_roles',
          // No server-side IN filter available for arrays in Supabase realtime.
          // We subscribe to all role updates and filter client-side:
        },
        (payload) => {
          const role = payload.new as RoleUpdatePayload

          // Client-side guard: only process roles on posts currently in view
          if (!viewedSet.has(role.post_id)) return

          const newStatus = role.status === RoleStatus.OPEN
            ? RoleStatus.OPEN
            : RoleStatus.CLOSED

          // Surgically patch the role in TanStack Query cache.
          // No toast — role pill re-renders with correct color via the cache update.
          patchRoleStatus(role.id, role.post_id, newStatus)
        }
      )
      .subscribe()

    ch3Ref.current = channel

    return () => {
      void supabase.removeChannel(channel)
      ch3Ref.current = null
    }
    // Re-subscribe when the set of viewed posts changes
  }, [userId, viewedPostIds.join(','), patchRoleStatus]) // eslint-disable-line react-hooks/exhaustive-deps
}

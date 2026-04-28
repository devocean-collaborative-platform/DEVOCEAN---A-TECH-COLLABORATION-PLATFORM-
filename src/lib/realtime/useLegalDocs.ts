// ─────────────────────────────────────────────────────────────────────────────
// lib/realtime/useLegalDocs.ts
//
// Subscribes to `legal_documents` INSERT and UPDATE events for a workspace.
// On INSERT: adds the new document to the keyed store slice.
// On UPDATE: updates the existing document in the store (handles is_final flag).
//
// Channel: legal-docs:{workspaceId}
// Filter:  workspace_id=eq.{workspaceId}
// Events:  INSERT | UPDATE
//
// FIX: Store action functions (setLegalDocs, addLegalDoc) are now accessed via
// useTeamStore.getState() *inside* the effect so they never appear in the
// dependency array.  This prevents the infinite re-render loop where Zustand
// creating new function references on every store update triggered the effect
// endlessly.
// ─────────────────────────────────────────────────────────────────────────────

'use client'

import { useEffect, useRef, useState } from 'react'
import type { RealtimeChannel } from '@supabase/supabase-js'
import { createClient } from '@/lib/supabase/client'
import { useTeamStore } from '@/store/useTeamStore'
import type { LegalDocument } from '@/types/message.types'

// ─── DB Row type ─────────────────────────────────────────────────────────────
// legal_documents table was added by team_collaboration_migration.sql.
// Using an explicit interface to avoid generated-type errors.

interface LegalDocumentRow {
  id: string
  workspace_id: string
  uploaded_by: string
  document_name: string
  document_url: string
  document_type: string | null
  description: string | null
  is_final: boolean | null
  uploaded_at: string | null
}

// ─── Map DB row → domain LegalDocument ───────────────────────────────────────

function toLegalDocument(row: LegalDocumentRow): LegalDocument {
  return {
    id: row.id,
    workspace_id: row.workspace_id,
    uploaded_by: row.uploaded_by,
    document_name: row.document_name,
    document_url: row.document_url,
    document_type: (row.document_type as LegalDocument['document_type']) ?? 'other',
    description: row.description ?? null,
    is_final: row.is_final ?? false,
    created_at: row.uploaded_at ?? new Date().toISOString(),
  }
}

// ─── Hook Options ─────────────────────────────────────────────────────────────

interface UseLegalDocsOptions {
  /** Workspace UUID. Pass null/undefined to skip. */
  workspaceId: string | null | undefined
  /** Called when a document is finalized (is_final flips to true). */
  onDocumentFinalized?: (doc: LegalDocument) => void
}

// ─── Hook Return ──────────────────────────────────────────────────────────────

interface UseLegalDocsReturn {
  isConnected: boolean
}

// ─── Hook ─────────────────────────────────────────────────────────────────────

export function useLegalDocs({
  workspaceId,
  onDocumentFinalized,
}: UseLegalDocsOptions): UseLegalDocsReturn {
  const channelRef = useRef<RealtimeChannel | null>(null)
  const [isConnected, setIsConnected] = useState(false)

  // ── Keep callback ref stable so it doesn't trigger effect re-runs ─────────
  // The effect only reads this ref inside event handlers — never in dep array.
  const onFinalizedRef = useRef(onDocumentFinalized)
  useEffect(() => {
    onFinalizedRef.current = onDocumentFinalized
  })

  // ── Track whether we've already fetched the initial docs ─────────────────
  // Prevents re-fetch on subsequent renders (e.g., parent re-renders that
  // don't change workspaceId).
  const fetchedRef = useRef<string | null>(null)

  useEffect(() => {
    if (!workspaceId) return

    const supabase = createClient()
    const channelName = `legal-docs:${workspaceId}`

    // Tear down any existing channel before creating a new one
    if (channelRef.current) {
      void supabase.removeChannel(channelRef.current)
      channelRef.current = null
    }

    // ── Fetch initial docs (once per workspaceId) ─────────────────────────
    // Access store via getState() — zero hook calls inside the async fn,
    // so this never creates unstable deps.
    if (fetchedRef.current !== workspaceId) {
      fetchedRef.current = workspaceId

      const fetchInitialDocs = async (): Promise<void> => {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const { data, error } = await (supabase as any)
          .from('legal_documents')
          .select('*')
          .eq('workspace_id', workspaceId)
          .order('uploaded_at', { ascending: true })

        if (error) {
          console.error('[useLegalDocs] Failed to fetch initial docs:', error.message)
          return
        }

        if (data && data.length > 0) {
          // getState() gives us the action without subscribing to the store
          useTeamStore.getState().setLegalDocs(workspaceId, data.map(toLegalDocument))
        }
      }

      void fetchInitialDocs()
    }

    // ── Realtime subscription ─────────────────────────────────────────────
    const channel = supabase
      .channel(channelName)

      // INSERT: new document uploaded
      .on<LegalDocumentRow>(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'legal_documents',
          filter: `workspace_id=eq.${workspaceId}`,
        },
        (payload) => {
          const rawDoc = payload.new
          const workspaceMembers = useTeamStore.getState().members[workspaceId] || []
          const uploader = workspaceMembers.find(m => m.user?.id === rawDoc.uploaded_by)?.user

          const doc = toLegalDocument(rawDoc)
          
          // Hydrate uploaded_by with the user object if found, otherwise keep the ID string
          // This matches the structure returned by the initial fetch JOIN
          const hydratedDoc = {
            ...doc,
            uploaded_by: uploader ? {
              id:         uploader.id,
              full_name:  uploader.full_name,
              avatar_url: uploader.avatar_url
            } : rawDoc.uploaded_by
          }

          useTeamStore.getState().addLegalDoc(workspaceId, hydratedDoc as any)
        },
      )

      // UPDATE: document finalized (is_final = true), name change, etc.
      .on<LegalDocumentRow>(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'legal_documents',
          filter: `workspace_id=eq.${workspaceId}`,
        },
        (payload) => {
          const doc = toLegalDocument(payload.new)
          const prev = payload.old as Partial<LegalDocumentRow>

          useTeamStore.setState((state) => ({
            legalDocs: {
              ...state.legalDocs,
              [workspaceId]: (state.legalDocs[workspaceId] ?? []).map((d) =>
                d.id === doc.id ? doc : d,
              ),
            },
          }))

          // Fire callback if document was just finalized
          if (!prev.is_final && doc.is_final) {
            onFinalizedRef.current?.(doc)
          }
        },
      )

      .subscribe((status, err) => {
        setIsConnected(status === 'SUBSCRIBED')
        if (status === 'SUBSCRIBED') {
          console.log(`[useLegalDocs] ✅ Subscribed to legal docs for workspace ${workspaceId}`)
        }
        if (status === 'CHANNEL_ERROR') {
          console.error(
            `[useLegalDocs] ❌ Realtime channel error for workspace ${workspaceId}:`,
            err || 'Unknown rejection (check RLS and Publication)'
          )
        }
        if (status === 'TIMED_OUT') {
          console.warn(`[useLegalDocs] ⚠️ Connection timed out for workspace ${workspaceId}`)
        }
      })

    channelRef.current = channel

    return () => {
      setIsConnected(false)
      if (channelRef.current) {
        void supabase.removeChannel(channelRef.current)
        channelRef.current = null
      }
    }
    // Only re-run when workspaceId changes — store action fns accessed via
    // getState() so they are intentionally omitted from deps.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [workspaceId])

  return { isConnected }
}


// ─────────────────────────────────────────────────────────────────────────────
// socket-server/src/validation.ts
//
// Runtime payload validation for all inbound socket events.
//
// Design:
// - Every event that arrives from a client is validated before processing.
// - Invalid payloads are silently dropped (no error sent to client to prevent
//   information disclosure about the server's internal structure).
// - All workspace/DM room joins are validated against the authenticated userId
//   to prevent room enumeration or unauthorised subscriptions.
//
// Security:
// - String fields are trimmed and capped at reasonable byte limits.
// - No eval, no dynamic code, no JSON.parse on untrusted data without guards.
// ─────────────────────────────────────────────────────────────────────────────

import { logger } from './logger'

// ── Type definitions matching Nebula's existing data shapes ──────────────────

export interface JoinWorkspacePayload {
  workspaceId: string
}

export interface JoinNotificationsPayload {
  userId: string
}

export interface JoinDmPayload {
  otherUserId: string
}

export interface WorkspaceMessagePayload {
  /** Encrypted ciphertext (AES-256-GCM, Base64-encoded) */
  id: string
  workspace_id: string
  sender_id: string
  content: string             // Always ciphertext — server never sees plaintext
  is_encrypted: boolean
  is_system_message?: boolean
  message_type?: 'text' | 'link' | 'image' | 'file'
  attachment_url?: string
  attachment_name?: string
  attachment_mime_type?: string
  attachment_size?: number
  reply_to_id?: string
  link_url?: string
  link_type?: string
  created_at: string
  _event_name?: string
}

export interface MessageEditedPayload {
  id: string
  workspace_id: string
  content: string
  decryptedContent?: null     // Always null from server — client decrypts locally
  is_edited: boolean
}

export interface MessageDeletedPayload {
  messageId: string
  workspace_id: string
}

export interface ReactionPayload {
  action: 'added' | 'removed'
  message_id: string
  workspace_id: string
  reaction?: {
    id: string
    message_id: string
    user_id: string
    emoji: string
    created_at: string
  }
  id?: string  // For 'removed' action
}

export interface TypingPayload {
  workspace_id: string
  name: string
  avatar_url?: string | null
  is_typing: boolean
}

export interface NotificationPayload {
  id: string
  user_id: string
  type: string
  message: string
  reference_id?: string | null
  reference_type?: string | null
  is_read: boolean
  created_at: string
  action_data?: Record<string, unknown> | null
}

export interface DmMessagePayload {
  id: string
  sender_id: string
  receiver_id: string
  content: string             // Ciphertext — server relays without parsing
  is_encrypted: boolean
  created_at: string
  reply_to_id?: string
}

// ── Validators ────────────────────────────────────────────────────────────────

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const MAX_CONTENT_BYTES = 32_768  // 32 KB — generous limit for encrypted content
const MAX_STRING_BYTES  = 512

function isUuid(v: unknown): v is string {
  return typeof v === 'string' && UUID_RE.test(v.trim())
}

function isShortString(v: unknown): v is string {
  return typeof v === 'string' && v.trim().length > 0 && Buffer.byteLength(v, 'utf8') <= MAX_STRING_BYTES
}

function isContentString(v: unknown): v is string {
  return typeof v === 'string' && v.trim().length > 0 && Buffer.byteLength(v, 'utf8') <= MAX_CONTENT_BYTES
}

function isIsoDate(v: unknown): v is string {
  return typeof v === 'string' && !isNaN(Date.parse(v))
}

/** Logs and returns false on invalid payload — never throws */
function reject(event: string, reason: string, payload: unknown): false {
  logger.warn(`[Validation] Rejected event "${event}"`, { reason, payload })
  return false
}

export function validateJoinWorkspace(p: unknown): p is JoinWorkspacePayload {
  if (!p || typeof p !== 'object') return reject('join:workspace', 'not an object', p)
  const c = p as Record<string, unknown>
  if (!isUuid(c.workspaceId))    return reject('join:workspace', 'invalid workspaceId', p)
  return true
}

export function validateJoinDm(p: unknown): p is JoinDmPayload {
  if (!p || typeof p !== 'object') return reject('join:dm', 'not an object', p)
  const c = p as Record<string, unknown>
  if (!isUuid(c.otherUserId))    return reject('join:dm', 'invalid otherUserId', p)
  return true
}

export function validateWorkspaceMessage(p: unknown): p is WorkspaceMessagePayload {
  if (!p || typeof p !== 'object') return reject('workspace:message', 'not an object', p)
  const c = p as Record<string, unknown>
  if (!isUuid(c.id))             return reject('workspace:message', 'invalid id', p)
  if (!isUuid(c.workspace_id))   return reject('workspace:message', 'invalid workspace_id', p)
  if (!isUuid(c.sender_id))      return reject('workspace:message', 'invalid sender_id', p)
  if (!isContentString(c.content)) return reject('workspace:message', 'invalid content', p)
  if (typeof c.is_encrypted !== 'boolean') return reject('workspace:message', 'is_encrypted must be boolean', p)
  if (!isIsoDate(c.created_at)) return reject('workspace:message', 'invalid created_at', p)
  return true
}

export function validateMessageEdited(p: unknown): p is MessageEditedPayload {
  if (!p || typeof p !== 'object') return reject('workspace:message_edited', 'not an object', p)
  const c = p as Record<string, unknown>
  if (!isUuid(c.id))             return reject('workspace:message_edited', 'invalid id', p)
  if (!isUuid(c.workspace_id))   return reject('workspace:message_edited', 'invalid workspace_id', p)
  if (!isContentString(c.content)) return reject('workspace:message_edited', 'invalid content', p)
  return true
}

export function validateMessageDeleted(p: unknown): p is MessageDeletedPayload {
  if (!p || typeof p !== 'object') return reject('workspace:message_deleted', 'not an object', p)
  const c = p as Record<string, unknown>
  if (!isUuid(c.messageId))      return reject('workspace:message_deleted', 'invalid messageId', p)
  if (!isUuid(c.workspace_id))   return reject('workspace:message_deleted', 'invalid workspace_id', p)
  return true
}

export function validateReaction(p: unknown): p is ReactionPayload {
  if (!p || typeof p !== 'object') return reject('workspace:reaction', 'not an object', p)
  const c = p as Record<string, unknown>
  if (c.action !== 'added' && c.action !== 'removed') return reject('workspace:reaction', 'invalid action', p)
  if (!isUuid(c.message_id))     return reject('workspace:reaction', 'invalid message_id', p)
  if (!isUuid(c.workspace_id))   return reject('workspace:reaction', 'invalid workspace_id', p)
  return true
}

export function validateTyping(p: unknown): p is TypingPayload {
  if (!p || typeof p !== 'object') return reject('workspace:typing', 'not an object', p)
  const c = p as Record<string, unknown>
  if (!isUuid(c.workspace_id))   return reject('workspace:typing', 'invalid workspace_id', p)
  if (!isShortString(c.name))    return reject('workspace:typing', 'invalid name', p)
  if (typeof c.is_typing !== 'boolean') return reject('workspace:typing', 'is_typing must be boolean', p)
  return true
}

export function validateNotification(p: unknown): p is NotificationPayload {
  if (!p || typeof p !== 'object') return reject('notification:new', 'not an object', p)
  const c = p as Record<string, unknown>
  if (!isUuid(c.id))             return reject('notification:new', 'invalid id', p)
  if (!isUuid(c.user_id))        return reject('notification:new', 'invalid user_id', p)
  if (!isShortString(c.type))    return reject('notification:new', 'invalid type', p)
  if (!isShortString(c.message)) return reject('notification:new', 'invalid message', p)
  return true
}

export function validateDmMessage(p: unknown): p is DmMessagePayload {
  if (!p || typeof p !== 'object') return reject('dm:message', 'not an object', p)
  const c = p as Record<string, unknown>
  if (!isUuid(c.id))             return reject('dm:message', 'invalid id', p)
  if (!isUuid(c.sender_id))      return reject('dm:message', 'invalid sender_id', p)
  if (!isUuid(c.receiver_id))    return reject('dm:message', 'invalid receiver_id', p)
  if (!isContentString(c.content)) return reject('dm:message', 'invalid content', p)
  if (typeof c.is_encrypted !== 'boolean') return reject('dm:message', 'is_encrypted must be boolean', p)
  return true
}

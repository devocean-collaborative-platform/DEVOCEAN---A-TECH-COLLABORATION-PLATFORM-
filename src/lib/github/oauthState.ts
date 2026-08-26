import { createHmac, timingSafeEqual } from 'crypto'

const MAX_STATE_AGE_MS = 10 * 60 * 1000

export interface GitHubOAuthState {
  workspaceId: string
  userId: string
  nonce: string
  issuedAt: number
}

function getSigningSecret() {
  const secret = process.env.GITHUB_CLIENT_SECRET?.trim()
  if (!secret) throw new Error('GitHub OAuth is not configured')
  return secret
}

function sign(payload: string) {
  return createHmac('sha256', getSigningSecret()).update(payload).digest('base64url')
}

/** Creates an authenticated, short-lived OAuth state value. */
export function createGitHubOAuthState(state: Omit<GitHubOAuthState, 'issuedAt'>) {
  const payload = Buffer.from(JSON.stringify({ ...state, issuedAt: Date.now() })).toString('base64url')
  return `${payload}.${sign(payload)}`
}

/** Returns null when the state has been tampered with, is malformed, or has expired. */
export function verifyGitHubOAuthState(value: string): GitHubOAuthState | null {
  const [payload, signature] = value.split('.')
  if (!payload || !signature) return null

  const expected = sign(payload)
  const actualBuffer = Buffer.from(signature)
  const expectedBuffer = Buffer.from(expected)
  if (actualBuffer.length !== expectedBuffer.length || !timingSafeEqual(actualBuffer, expectedBuffer)) {
    return null
  }

  try {
    const state = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as GitHubOAuthState
    if (!state.workspaceId || !state.userId || !state.nonce || !Number.isFinite(state.issuedAt)) return null
    if (Date.now() - state.issuedAt > MAX_STATE_AGE_MS || state.issuedAt > Date.now() + 60_000) return null
    return state
  } catch {
    return null
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// src/lib/socket/index.ts
// Barrel export — import socket hooks from '@/lib/socket'
// ─────────────────────────────────────────────────────────────────────────────

export { getSocket, destroySocket, setSocketTokenProvider } from './client'
export { useNotificationSocket } from './useNotificationSocket'
export { useWorkspaceSocket } from './useWorkspaceSocket'
export type { UseWorkspaceSocketOptions } from './useWorkspaceSocket'

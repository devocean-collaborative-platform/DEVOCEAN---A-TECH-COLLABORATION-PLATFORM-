// ─── Link type detection ────────────────────────────────────────────────────
// Extracted from TeamChat.tsx for reuse and to reduce component file size.

export type ValidLinkType =
  | 'github_pr' | 'github_repo' | 'github' | 'figma'
  | 'youtube'
  | 'zoom' | 'meet' | 'teams' | 'whereby' | 'video_call'
  | 'loom' | 'vercel' | 'meeting' | 'other' | 'generic'

export function classifyUrl(url: string): ValidLinkType {
  if (/github\.com\/[^/\s]+\/[^/\s]+\/pull\/\d+/i.test(url)) return 'github_pr'
  if (/github\.com\/[^/\s]+\/[^/\s]+/i.test(url)) return 'github_repo'
  if (/github\.com/i.test(url)) return 'github'
  if (/(youtube\.com|youtu\.be)/i.test(url)) return 'youtube'
  if (/figma\.com/i.test(url)) return 'figma'
  if (/zoom\.us/i.test(url)) return 'zoom'
  if (/meet\.google\.com/i.test(url)) return 'meet'
  if (/teams\.microsoft\.com/i.test(url)) return 'teams'
  if (/whereby\.com/i.test(url)) return 'whereby'
  if (/loom\.com\/share/i.test(url)) return 'loom'
  if (/vercel\.app/i.test(url)) return 'vercel'
  if (/(zoom\.us|meet\.google\.com|teams\.microsoft\.com|whereby\.com|video|call)/i.test(url)) return 'video_call'
  return 'generic'
}

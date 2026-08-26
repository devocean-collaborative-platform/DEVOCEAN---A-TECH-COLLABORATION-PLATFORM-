import type { TaskPlanningMetadata } from '@/types/task.types'

const MAX_LABELS = 12
const MAX_LINKS = 12
const MAX_MEMBERS = 50

const cleanText = (value: unknown, maxLength: number) =>
  typeof value === 'string' ? value.trim().slice(0, maxLength) : undefined

const cleanIds = (value: unknown, maxLength: number) =>
  Array.isArray(value)
    ? [...new Set(value.filter((item): item is string => typeof item === 'string' && /^[0-9a-f-]{36}$/i.test(item)))].slice(0, maxLength)
    : undefined

/** Restricts planning metadata to safe, predictable values before persisting it. */
export function sanitizeTaskPlanningMetadata(value: unknown): TaskPlanningMetadata {
  const input = value && typeof value === 'object' ? value as Record<string, unknown> : {}
  const labels = Array.isArray(input.labels)
    ? [...new Set(input.labels.map(label => cleanText(label, 32)).filter(Boolean) as string[])].slice(0, MAX_LABELS)
    : undefined
  const linkedPrUrls = Array.isArray(input.linked_pr_urls)
    ? [...new Set(input.linked_pr_urls.filter((url): url is string => typeof url === 'string' && /^https:\/\/github\.com\/[^/]+\/[^/]+\/pull\/\d+\/?$/i.test(url)))].slice(0, MAX_LINKS)
    : undefined
  const points = Number(input.estimate_points)

  return {
    internal_state: ['normal', 'blocked', 'waiting_member', 'waiting_client', 'pending_review'].includes(String(input.internal_state))
      ? input.internal_state as TaskPlanningMetadata['internal_state']
      : undefined,
    blocked_reason: cleanText(input.blocked_reason, 500),
    waiting_on_member_id: cleanIds([input.waiting_on_member_id], 1)?.[0],
    completed_by_id: input.completed_by_id === null ? null : cleanIds([input.completed_by_id], 1)?.[0],
    waiting_reason: cleanText(input.waiting_reason, 500),
    waiting_client_reason: cleanText(input.waiting_client_reason, 500),
    reviewer_id: cleanIds([input.reviewer_id], 1)?.[0],
    labels,
    estimate_points: Number.isInteger(points) && points >= 0 && points <= 100 ? points : undefined,
    sprint: cleanText(input.sprint, 80),
    milestone: cleanText(input.milestone, 80),
    start_date: typeof input.start_date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(input.start_date) ? input.start_date : undefined,
    dependency_ids: cleanIds(input.dependency_ids, MAX_MEMBERS),
    watcher_ids: cleanIds(input.watcher_ids, MAX_MEMBERS),
    linked_pr_urls: linkedPrUrls,
    linked_thread_id: cleanIds([input.linked_thread_id], 1)?.[0],
    thread_url: cleanText(input.thread_url, 240),
  }
}

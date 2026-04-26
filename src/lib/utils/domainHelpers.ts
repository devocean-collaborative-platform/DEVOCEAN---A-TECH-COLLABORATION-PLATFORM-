import { DOMAINS, type Domain } from '@/constants/domains'

export function getDomainBySlug(slug: string | null | undefined): Domain | undefined {
  if (!slug) return undefined
  return DOMAINS.find((domain) => domain.id === slug)
}

export function getAccentColor(slug: string | null | undefined): string {
  const domain = getDomainBySlug(slug)
  return domain?.accentColor || '#7B2FFF' // Fallback to generic brand purple
}

export function getDomainIcon(slug: string | null | undefined): string {
  const domain = getDomainBySlug(slug)
  return domain?.icon || '✨' // Generic particle icon fallback
}


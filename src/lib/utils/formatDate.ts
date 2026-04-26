import { 
  formatDistanceToNow, 
  format, 
  differenceInMonths, 
  parseISO, 
  isValid, 
  isToday, 
  isYesterday 
} from 'date-fns'

export function formatRelative(date: string | Date | null | undefined): string {
  if (!date) return ''
  const parsed = typeof date === 'string' ? parseISO(date) : date
  if (!isValid(parsed)) return ''
  return formatDistanceToNow(parsed, { addSuffix: true })
}

export function formatAbsolute(date: string | Date | null | undefined, token = 'MMMM d, yyyy'): string {
  if (!date) return ''
  const parsed = typeof date === 'string' ? parseISO(date) : date
  if (!isValid(parsed)) return ''
  return format(parsed, token)
}

export function formatChatHeader(date: string | Date | null | undefined): string {
  if (!date) return ''
  const parsed = typeof date === 'string' ? parseISO(date) : date
  if (!isValid(parsed)) return ''
  
  if (isToday(parsed)) return 'Today'
  if (isYesterday(parsed)) return 'Yesterday'
  
  return format(parsed, 'EEEE, MMMM d, yyyy')
}

export function calcDuration(startDate: string | null, endDate: string | null): string {
  if (!startDate) return ''
  const start = parseISO(startDate)
  const end = endDate ? parseISO(endDate) : new Date()
  
  if (!isValid(start) || !isValid(end)) return ''

  const totalMonths = differenceInMonths(end, start)
  
  if (totalMonths < 1) return 'Less than a month'
  if (totalMonths < 12) return `${totalMonths} mo${totalMonths > 1 ? 's' : ''}`
  
  const years = Math.floor(totalMonths / 12)
  const months = totalMonths % 12
  
  if (months === 0) return `${years} yr${years > 1 ? 's' : ''}`
  return `${years} yr${years > 1 ? 's' : ''} ${months} mo${months > 1 ? 's' : ''}`
}


// src/features/github-activity/constants.ts

export const PR_DRAWER_WIDTH = '42%'
export const MAX_DIFF_LINES_SHOWN = 200
export const APPROVAL_THRESHOLD = 1 // PRs unlock merge after this many approvals

export const STATUS_STYLES = {
  open:               { bg: 'bg-emerald-500/10', text: 'text-emerald-400', border: 'border-emerald-500/20' },
  approved:           { bg: 'bg-blue-500/10',    text: 'text-blue-400',    border: 'border-blue-500/20'    },
  changes_requested:  { bg: 'bg-amber-500/10',   text: 'text-amber-400',   border: 'border-amber-500/20'   },
  merged:             { bg: 'bg-purple-500/10',  text: 'text-purple-400',  border: 'border-purple-500/20'  },
  closed:             { bg: 'bg-white/5',        text: 'text-white/40',    border: 'border-white/10'       },
} as const

export const ACTION_STYLES = {
  approved:           { icon: '✅', text: 'text-emerald-400' },
  changes_requested:  { icon: '🔁', text: 'text-amber-400'   },
  merged:             { icon: '🟣', text: 'text-purple-400'  },
  commented:          { icon: '💬', text: 'text-blue-400'    },
} as const

export const POSTS_PER_PAGE = 12;
export const DEBOUNCE_DELAY = 300;
export const MAX_ROLES_PER_POST = 8;
export const MAX_VISIBLE_ROLES_ON_CARD = 4;

export const PROPOSAL_STATUS_LABELS: Record<string, string> = {
  PENDING: 'Pending',
  UNDER_REVIEW: 'Under Review',
  ACCEPTED: 'Accepted',
  REJECTED: 'Rejected',
  WITHDRAWN: 'Withdrawn',
};

export const AVAILABILITY_OPTIONS = [
  { value: '5-10', label: '5-10 hours / week' },
  { value: '10-20', label: '10-20 hours / week' },
  { value: '20-30', label: '20-30 hours / week' },
  { value: 'fulltime', label: 'Full Time' },
];

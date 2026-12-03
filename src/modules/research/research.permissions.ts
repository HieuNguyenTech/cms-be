/** Reading approved, published projects is public. Approving is kept apart from editing. */
export const RESEARCH_PERMISSIONS = {
  Manage: 'research:manage',
  Approve: 'research:approve'
} as const

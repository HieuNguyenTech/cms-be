export const VARIETY_PERMISSIONS = {
  /** Sees every variety, whatever its review status. */
  Read: 'variety:read',
  /** Approves, rejects and deletes. */
  Manage: 'variety:manage'
} as const

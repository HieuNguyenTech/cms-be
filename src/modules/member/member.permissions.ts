export const MEMBER_PERMISSIONS = {
  Read: 'member:read',
  Manage: 'member:manage',
  /** Held by members: their own profile and varieties, nothing of anyone else. */
  Portal: 'member:portal'
} as const

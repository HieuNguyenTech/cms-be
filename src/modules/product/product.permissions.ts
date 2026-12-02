export const PRODUCT_PERMISSIONS = {
  /** Sees every product and category, whatever its review status. */
  Read: 'product:read',
  /** Manages categories, approves, rejects and deletes products. */
  Manage: 'product:manage'
} as const

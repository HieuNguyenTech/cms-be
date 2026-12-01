/** Reading published events is public. Registrations hold personal data, so they have their own. */
export const EVENT_PERMISSIONS = {
  Manage: 'event:manage',
  RegistrationRead: 'event:registration:read',
  RegistrationManage: 'event:registration:manage'
} as const

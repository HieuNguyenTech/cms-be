import { ASSOCIATION_PERMISSIONS } from './association/association.permissions'
import { BLOG_PERMISSIONS } from './blog/blog.permissions'
import { ROLE_PERMISSIONS } from './role/role.permissions'
import { USER_PERMISSIONS } from './user/user.permissions'
import { CONTACT_PERMISSIONS } from './contact/contact.permissions'
import { MEDIA_PERMISSIONS } from './media/media.permissions'
import { MEMBER_PERMISSIONS } from './member/member.permissions'
import { SETTINGS_PERMISSIONS } from './settings/settings.permissions'
import { EVENT_PERMISSIONS } from './event/event.permissions'
import { PRODUCT_PERMISSIONS } from './product/product.permissions'
import { LEGAL_PERMISSIONS } from './legal/legal.permissions'
import { RESEARCH_PERMISSIONS } from './research/research.permissions'

/** Every permission in the system. Add the file of each new module here. */
export const ALL_PERMISSIONS: string[] = [
  ...Object.values(ROLE_PERMISSIONS),
  ...Object.values(USER_PERMISSIONS),
  ...Object.values(CONTACT_PERMISSIONS),
  ...Object.values(ASSOCIATION_PERMISSIONS),
  ...Object.values(BLOG_PERMISSIONS),
  ...Object.values(MEDIA_PERMISSIONS),
  ...Object.values(MEMBER_PERMISSIONS),
  ...Object.values(SETTINGS_PERMISSIONS),
  ...Object.values(EVENT_PERMISSIONS),
  ...Object.values(PRODUCT_PERMISSIONS),
  ...Object.values(LEGAL_PERMISSIONS),
  ...Object.values(RESEARCH_PERMISSIONS)
]

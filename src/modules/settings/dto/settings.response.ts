import { ContactSettings, SettingsDocument, SiteSettings } from '../schemas/settings.schema'

/** What the public website shows. Never the mail settings. */
export class PublicSettingsResponse {
  contact: ContactSettings
  site: SiteSettings

  static from(settings: SettingsDocument | null): PublicSettingsResponse {
    return { contact: settings?.contact ?? {}, site: settings?.site ?? {} }
  }
}

export class MailSettingsResponse {
  host?: string
  port?: number
  user?: string
  from?: string
  loginUrl?: string
  /** The password itself is never returned. */
  hasPassword: boolean
  /** Where the server in use is set. */
  source: 'database' | 'environment' | 'none'
}

export class SettingsResponse extends PublicSettingsResponse {
  mail: MailSettingsResponse
}

export interface MailSettings {
  host: string
  port: number
  user?: string
  password?: string
  from: string
}

export interface MailMessage {
  to: string
  subject: string
  text: string
}

/** Returns nothing when it has no server, so that the one of the environment is used. */
export type MailSettingsSource = () => Promise<MailSettings | undefined>

export abstract class MailService {
  /** Lets a module provide settings that can change while the app runs, without a dependency on it. */
  abstract useSettings(source: MailSettingsSource): void

  /** False while no mail server is set up: nothing can be sent. */
  abstract isConfigured(): Promise<boolean>

  /** Rejects when the mail server does not take the message. */
  abstract send(message: MailMessage): Promise<void>
}

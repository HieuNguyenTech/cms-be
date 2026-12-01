import { Inject, Injectable } from '@nestjs/common'
import { createTransport } from 'nodemailer'
import { APP_CONFIG, AppConfig } from '@app/config/app-config'
import { MailMessage, MailService, MailSettings, MailSettingsSource } from './mail.service'

/** A request waits for the mail, so a silent server must not hold it for long. */
const TIMEOUT_MS = 10_000

@Injectable()
export class SmtpMailService extends MailService {
  private source?: MailSettingsSource

  constructor(@Inject(APP_CONFIG) private readonly config: AppConfig) {
    super()
  }

  useSettings(source: MailSettingsSource): void {
    this.source = source
  }

  async isConfigured(): Promise<boolean> {
    return !!(await this.settings())
  }

  async send(message: MailMessage): Promise<void> {
    const settings = await this.settings()
    if (!settings) throw new Error('No mail server is configured')

    const { host, port, user, password, from } = settings
    // Created for each message: the settings may have changed since the last one.
    const transport = createTransport({
      host,
      port,
      // Port 465 starts encrypted; the others upgrade with STARTTLS.
      secure: port === 465,
      // Passwords are never sent over a plain connection.
      requireTLS: !!user,
      auth: user ? { user, pass: password } : undefined,
      connectionTimeout: TIMEOUT_MS,
      greetingTimeout: TIMEOUT_MS,
      socketTimeout: TIMEOUT_MS
    })
    await transport.sendMail({ from, ...message })
  }

  private async settings(): Promise<MailSettings | undefined> {
    return (await this.source?.()) ?? this.config.mail
  }
}

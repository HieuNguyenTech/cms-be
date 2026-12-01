import { MailMessage, MailService } from '@app/core/mail/mail.service'

/** Keeps the messages instead of sending them. */
export class MemoryMailService extends MailService {
  readonly sent: MailMessage[] = []
  fails = false

  useSettings(): void {}

  async isConfigured(): Promise<boolean> {
    return true
  }

  async send(message: MailMessage): Promise<void> {
    if (this.fails) throw new Error('The mail server is down')
    this.sent.push(message)
  }
}

import { BadRequestException, Inject, Injectable, Logger, OnModuleInit } from '@nestjs/common'
import { InjectModel } from '@nestjs/mongoose'
import { Model } from 'mongoose'
import { APP_CONFIG, AppConfig } from '@app/config/app-config'
import { MailService, MailSettings } from '@app/core/mail/mail.service'
import { ContactSettingsDto, MailSettingsDto, SiteSettingsDto } from '../dto/settings.dto'
import { MailSettingsResponse, SettingsResponse } from '../dto/settings.response'
import { Settings, SETTINGS_KEY, SettingsDocument, StoredMailSettings } from '../schemas/settings.schema'
import { open, seal } from './secret-box'

const DEFAULT_SMTP_PORT = 587

@Injectable()
export class SettingsService implements OnModuleInit {
  private readonly logger = new Logger(SettingsService.name)

  constructor(
    @InjectModel(Settings.name) private readonly settingsModel: Model<Settings>,
    private readonly mailService: MailService,
    @Inject(APP_CONFIG) private readonly config: AppConfig
  ) {}

  async onModuleInit() {
    this.mailService.useSettings(() => this.mailSettings())
    await this.settingsModel.init()
  }

  find(): Promise<SettingsDocument | null> {
    return this.settingsModel.findOne({ key: SETTINGS_KEY }).exec()
  }

  async describe(): Promise<SettingsResponse> {
    const settings = await this.find()
    return {
      contact: settings?.contact ?? {},
      site: settings?.site ?? {},
      mail: this.describeMail(settings?.mail ?? {})
    }
  }

  async saveContact(contact: ContactSettingsDto): Promise<void> {
    await this.save({ contact })
  }

  async saveSite(site: SiteSettingsDto): Promise<void> {
    await this.save({ site })
  }

  async saveMail(dto: MailSettingsDto): Promise<void> {
    const saved = (await this.find())?.mail ?? {}
    const host = dto.host || undefined
    const loginUrl = dto.loginUrl || undefined
    if (!host) return this.save({ mail: { loginUrl } })

    const user = dto.user || undefined
    const port = dto.port ?? DEFAULT_SMTP_PORT
    const from = dto.from || undefined
    if (!from && !user) throw new BadRequestException('A sender address is required')

    let encryptedPassword: string | undefined
    if (user && dto.password) {
      encryptedPassword = seal(dto.password, this.config.jwtSecret)
    } else if (user) {
      // The saved password is only ever sent to the server and account it was entered for.
      const same = saved.host === host && saved.port === port && saved.user === user
      if (!same || !saved.encryptedPassword) {
        throw new BadRequestException('Enter the password of this mail server')
      }
      encryptedPassword = saved.encryptedPassword
    }

    await this.save({ mail: { host, port, user, encryptedPassword, from, loginUrl } })
  }

  async loginUrl(): Promise<string> {
    return (await this.find())?.mail?.loginUrl || this.config.loginUrl
  }

  /** The mail server saved here, if it can be used. */
  private async mailSettings(): Promise<MailSettings | undefined> {
    const mail = (await this.find())?.mail
    if (!mail?.host) return undefined

    const { host, port = DEFAULT_SMTP_PORT, user, encryptedPassword } = mail
    let password: string | undefined
    if (encryptedPassword) {
      const opened = open(encryptedPassword, this.config.jwtSecret)
      if (opened === null) {
        this.logger.error('Cannot read the saved mail password: enter it again')
        return undefined
      }
      password = opened
    }
    return { host, port, user, password, from: mail.from || user || '' }
  }

  private describeMail(mail: StoredMailSettings): MailSettingsResponse {
    const { host, port, user, from, loginUrl, encryptedPassword } = mail
    return {
      host,
      port,
      user,
      from,
      loginUrl,
      hasPassword: !!encryptedPassword,
      source: host ? 'database' : this.config.mail ? 'environment' : 'none'
    }
  }

  private async save(changes: Partial<Pick<Settings, 'contact' | 'site' | 'mail'>>): Promise<void> {
    await this.settingsModel.updateOne({ key: SETTINGS_KEY }, { $set: changes }, { upsert: true }).exec()
  }
}

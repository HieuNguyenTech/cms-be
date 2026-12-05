import { createHash, randomBytes } from 'node:crypto'
import { BadRequestException, Injectable, Logger, ServiceUnavailableException } from '@nestjs/common'
import { CacheService } from '@app/core/cache/cache.service'
import { MailService } from '@app/core/mail/mail.service'
import { SettingsService } from '../../settings/services/settings.service'
import { UserService } from '../../user/services/user.service'
import { ForgotPasswordDto, ResetPasswordDto } from '../dto/auth.dto'

const LINK_MINUTES = 30
/** One mail per address in this time, whoever asks. */
const COOLDOWN_SECONDS = 60
/** The page of the website that takes the token. It is on the same site as the sign-in page. */
const RESET_PATH = '/vi/dat-lai-mat-khau'

interface ResetRequest {
  userId: string
  version: number
}

const hash = (value: string) => createHash('sha256').update(value).digest('hex')
/** Only a hash of the token is stored. */
const tokenKey = (token: string) => `auth:reset:${hash(token)}`
const cooldownKey = (email: string) => `auth:reset-cooldown:${hash(email.toLowerCase())}`

/** A new password for someone who forgot theirs, through a link mailed to their account. */
@Injectable()
export class PasswordResetService {
  private readonly logger = new Logger(PasswordResetService.name)

  constructor(
    private readonly userService: UserService,
    private readonly cache: CacheService,
    private readonly mailService: MailService,
    private readonly settingsService: SettingsService
  ) {}

  /** Answers the same whether or not the email has an account. */
  async request({ email }: ForgotPasswordDto): Promise<void> {
    if (!(await this.mailService.isConfigured())) {
      throw new ServiceUnavailableException('No mail server is configured')
    }
    // Not awaited: the response time must not reveal which emails exist.
    void this.sendLink(email).catch((error: unknown) => {
      this.logger.error(`Cannot send a password reset link: ${String(error)}`)
    })
  }

  /** Each link works once, and not after the password was changed some other way. */
  async reset({ token, newPassword }: ResetPasswordDto): Promise<void> {
    const request = await this.cache.take<ResetRequest>(tokenKey(token))
    const active = request && (await this.userService.findActiveWithRoles(request.userId))
    if (!request || !active || active.user.sessionVersion !== request.version) {
      throw new BadRequestException('Invalid or expired reset link')
    }
    // Also signs out every session and voids the other links.
    await this.userService.changePassword(request.userId, newPassword)
  }

  private async sendLink(email: string): Promise<void> {
    const user = await this.userService.findByEmailWithPassword(email)
    if (!user || user.disabled) return

    const key = cooldownKey(email)
    if (await this.cache.get(key)) return
    await this.cache.set(key, true, COOLDOWN_SECONDS)

    const token = randomBytes(32).toString('base64url')
    const request: ResetRequest = { userId: user.id as string, version: user.sessionVersion }
    await this.cache.set(tokenKey(token), request, LINK_MINUTES * 60)

    const link = new URL(RESET_PATH, await this.settingsService.loginUrl())
    link.searchParams.set('token', token)

    await this.mailService.send({
      to: user.email,
      subject: 'Đặt lại mật khẩu',
      text: [
        `Kính gửi ${user.name},`,
        '',
        'Chúng tôi nhận được yêu cầu đặt lại mật khẩu cho tài khoản của bạn.',
        `Mở liên kết sau để đặt mật khẩu mới (có hiệu lực trong ${LINK_MINUTES} phút, dùng một lần):`,
        '',
        link.toString(),
        '',
        'Nếu bạn không yêu cầu, hãy bỏ qua thư này. Mật khẩu hiện tại vẫn giữ nguyên.',
        '',
        'Văn phòng Hiệp hội'
      ].join('\n')
    })
  }
}

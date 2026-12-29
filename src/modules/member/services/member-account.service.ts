import { randomBytes } from 'node:crypto'
import { BadRequestException, Inject, Injectable, Logger } from '@nestjs/common'
import { APP_CONFIG, AppConfig } from '@app/config/app-config'
import { MailService } from '@app/core/mail/mail.service'
import { SettingsService } from '../../settings/services/settings.service'
import { MEMBER_ROLE_SLUG } from '../../role/schemas/role.schema'
import { RoleService } from '../../role/services/role.service'
import { UserService } from '../../user/services/user.service'
import { MEMBER_PERMISSIONS } from '../member.permissions'
import { InvitationStatus, MemberAccount, MemberDocument, MemberStatus } from '../schemas/member.schema'

const MEMBER_ROLE = { slug: MEMBER_ROLE_SLUG, name: 'Hội viên' }

/** 16 characters. */
const temporaryPassword = () => randomBytes(12).toString('base64url')

/**
 * The login of a member. Its only role opens their own profile and varieties. Accounts that
 * already existed, and accounts that were given another role since, are never changed from here.
 */
@Injectable()
export class MemberAccountService {
  private readonly logger = new Logger(MemberAccountService.name)
  private role?: Promise<string>

  constructor(
    private readonly userService: UserService,
    private readonly mailService: MailService,
    private readonly settingsService: SettingsService,
    private readonly roleService: RoleService,
    @Inject(APP_CONFIG) private readonly config: AppConfig
  ) {}

  /** MEMBER_DEFAULT_PASSWORD: one password for every account, given out by the office, no mail. */
  private get defaultPassword(): string | undefined {
    return this.config.memberDefaultPassword
  }

  /**
   * For a member who was just approved. Creates the account and sends its password, once. Without
   * `invite`, no mail goes out: the office sends a new password later.
   */
  async open(member: MemberDocument, { invite = true }: { invite?: boolean } = {}): Promise<void> {
    if (member.userId) {
      await this.userService.setMemberAccountDisabled(member.userId.toString(), await this.roleId(), false)
      return
    }

    const password = this.defaultPassword ?? temporaryPassword()
    const user = await this.userService.createMemberAccount(
      member.email,
      member.name,
      password,
      await this.roleId()
    )
    if (!user) {
      member.account = MemberAccount.Existing
      return
    }
    member.userId = user._id
    member.account = MemberAccount.Created
    if (this.defaultPassword) member.invitationStatus = InvitationStatus.DefaultPassword
    // Saved before the mail goes out: the account must be known even if sending it fails.
    await member.save()
    if (invite && !this.defaultPassword) await this.invite(member, password)
  }

  /** Sends a new password, for an invitation that did not arrive. */
  async resend(member: MemberDocument): Promise<void> {
    if (member.status !== MemberStatus.Approved || !member.userId) {
      throw new BadRequestException('This member has no account to send')
    }
    // With a default password there is nothing to mail: the password is set back to it.
    if (this.defaultPassword) {
      if (
        !(await this.userService.resetMemberPassword(
          member.userId.toString(),
          await this.roleId(),
          this.defaultPassword
        ))
      ) {
        throw new BadRequestException('Manage this account on the users page')
      }
      member.invitationStatus = InvitationStatus.DefaultPassword
      return
    }
    // The old password stays valid while there is no way to send the new one.
    if (!(await this.mailService.isConfigured())) {
      member.invitationStatus = InvitationStatus.NotConfigured
      return
    }
    const password = temporaryPassword()
    if (
      !(await this.userService.resetMemberPassword(member.userId.toString(), await this.roleId(), password))
    ) {
      throw new BadRequestException('Manage this account on the users page')
    }
    await this.invite(member, password)
  }

  /** Mails why the application was refused, or why an approval was withdrawn. */
  async notifyRejection(member: MemberDocument, revoked: boolean): Promise<void> {
    if (!(await this.mailService.isConfigured())) {
      member.rejectionMailStatus = InvitationStatus.NotConfigured
      return
    }
    try {
      await this.mailService.send({
        to: member.email,
        subject: revoked ? 'Hội viên Hiệp hội đã bị huỷ duyệt' : 'Đơn gia nhập Hiệp hội không được duyệt',
        text: [
          `Kính gửi ${member.name},`,
          '',
          revoked
            ? 'Tư cách hội viên của bạn tại Hiệp hội Thương mại Giống cây trồng Việt Nam đã bị huỷ duyệt.'
            : 'Đơn gia nhập Hiệp hội Thương mại Giống cây trồng Việt Nam của bạn chưa được duyệt.',
          '',
          'Lý do:',
          member.rejectionReason,
          '',
          'Văn phòng Hiệp hội'
        ].join('\n')
      })
      member.rejectionMailStatus = InvitationStatus.Sent
    } catch (error) {
      // The decision stands; the office sees the failure.
      this.logger.error(`Cannot send the rejection of member ${member.id}: ${String(error)}`)
      member.rejectionMailStatus = InvitationStatus.Failed
    }
  }

  async close(member: MemberDocument): Promise<void> {
    if (!member.userId) return
    await this.userService.setMemberAccountDisabled(member.userId.toString(), await this.roleId(), true)
  }

  async changeEmail(member: MemberDocument, email: string): Promise<void> {
    if (!member.userId || member.account !== MemberAccount.Created) return
    await this.userService.changeMemberEmail(member.userId.toString(), await this.roleId(), email)
  }

  async delete(member: MemberDocument): Promise<void> {
    if (!member.userId) return
    await this.userService.deleteMemberAccount(member.userId.toString(), await this.roleId())
  }

  /** For the accounts among `userIds` that have no role yet. */
  async grantRole(userIds: string[]): Promise<void> {
    if (userIds.length) await this.userService.grantMemberRole(userIds, await this.roleId())
  }

  /** A system role cannot be deleted, so its id is kept once known. A failure is tried again. */
  private roleId(): Promise<string> {
    this.role ??= this.roleService
      .ensureSystemRole(MEMBER_ROLE.slug, MEMBER_ROLE.name, [MEMBER_PERMISSIONS.Portal])
      .then(
        (role) => role.id as string,
        (error: unknown) => {
          this.role = undefined
          throw error
        }
      )
    return this.role
  }

  private async invite(member: MemberDocument, password: string): Promise<void> {
    if (!(await this.mailService.isConfigured())) {
      member.invitationStatus = InvitationStatus.NotConfigured
      return
    }
    try {
      await this.mailService.send({
        to: member.email,
        subject: 'Đơn gia nhập Hiệp hội đã được duyệt',
        text: [
          `Kính gửi ${member.name},`,
          '',
          'Đơn gia nhập Hiệp hội Thương mại Giống cây trồng Việt Nam của bạn đã được duyệt.',
          'Thông tin đăng nhập website:',
          '',
          `Địa chỉ: ${await this.settingsService.loginUrl()}`,
          `Tên đăng nhập: ${member.email}`,
          `Mật khẩu tạm: ${password}`,
          '',
          'Vui lòng không chia sẻ mật khẩu này.',
          '',
          'Văn phòng Hiệp hội'
        ].join('\n')
      })
      member.invitationStatus = InvitationStatus.Sent
      member.invitationSentAt = new Date()
    } catch (error) {
      // The approval stands; the office sees the failure and can send again.
      this.logger.error(`Cannot send the invitation of member ${member.id}: ${String(error)}`)
      member.invitationStatus = InvitationStatus.Failed
    }
  }
}

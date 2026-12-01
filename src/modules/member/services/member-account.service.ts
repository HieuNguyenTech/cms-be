import { randomBytes } from 'node:crypto'
import { BadRequestException, Injectable, Logger } from '@nestjs/common'
import { MailService } from '@app/core/mail/mail.service'
import { SettingsService } from '../../settings/services/settings.service'
import { RoleService } from '../../role/services/role.service'
import { UserService } from '../../user/services/user.service'
import { MEMBER_PERMISSIONS } from '../member.permissions'
import { InvitationStatus, MemberAccount, MemberDocument, MemberStatus } from '../schemas/member.schema'

/** Not `member`, which an administrator may already use for a role of their own. */
const MEMBER_ROLE = { slug: 'association_member', name: 'Hội viên' }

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
    private readonly roleService: RoleService
  ) {}

  /** For a member who was just approved. Creates the account and sends its password, once. */
  async open(member: MemberDocument): Promise<void> {
    if (member.userId) {
      await this.userService.setMemberAccountDisabled(member.userId.toString(), await this.roleId(), false)
      return
    }

    const password = temporaryPassword()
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
    // Saved before the mail goes out: the account must be known even if sending it fails.
    await member.save()
    await this.invite(member, password)
  }

  /** Sends a new password, for an invitation that did not arrive. */
  async resend(member: MemberDocument): Promise<void> {
    if (member.status !== MemberStatus.Approved || !member.userId) {
      throw new BadRequestException('This member has no account to send')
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

  async close(member: MemberDocument): Promise<void> {
    if (!member.userId) return
    await this.userService.setMemberAccountDisabled(member.userId.toString(), await this.roleId(), true)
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

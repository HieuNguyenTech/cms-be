import { Body, Controller, Get, Put } from '@nestjs/common'
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger'
import type { AuthUser } from '@app/common/auth/auth-user'
import { CurrentUser } from '@app/common/decorators/current-user.decorator'
import { RequirePermissions } from '@app/common/decorators/require-permissions.decorator'
import { MemberProfileDto } from '../dto/member-profile.dto'
import { OwnProfileResponse } from '../dto/member-profile.response'
import { MEMBER_PERMISSIONS } from '../member.permissions'
import { MemberService } from '../services/member.service'

/** What a signed-in member does with their own record. The record is found by the account. */
@ApiTags('member-portal')
@ApiBearerAuth()
@Controller('member-portal/profile')
@RequirePermissions(MEMBER_PERMISSIONS.Portal)
export class MemberPortalController {
  constructor(private readonly memberService: MemberService) {}

  @Get()
  async get(@CurrentUser() user: AuthUser): Promise<OwnProfileResponse> {
    return OwnProfileResponse.from(await this.memberService.findOwn(user.id))
  }

  @Put()
  async save(@CurrentUser() user: AuthUser, @Body() dto: MemberProfileDto): Promise<OwnProfileResponse> {
    return OwnProfileResponse.from(await this.memberService.saveOwnProfile(user.id, dto))
  }
}

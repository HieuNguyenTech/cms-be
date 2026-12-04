import { Controller, Delete, Param } from '@nestjs/common'
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger'
import type { AuthUser } from '@app/common/auth/auth-user'
import { CurrentUser } from '@app/common/decorators/current-user.decorator'
import { RequirePermissions } from '@app/common/decorators/require-permissions.decorator'
import { ParseObjectIdPipe } from '@app/common/validation/parse-object-id.pipe'
import { MEMBER_PERMISSIONS } from '../member.permissions'
import { BranchService } from '../services/branch.service'
import { MemberService } from '../services/member.service'

/** Leaving a branch of the signed-in member. It is found by their record, never named by the request. */
@ApiTags('member-portal')
@ApiBearerAuth()
@Controller('member-portal/branch')
@RequirePermissions(MEMBER_PERMISSIONS.Portal)
export class BranchPortalController {
  constructor(
    private readonly branchService: BranchService,
    private readonly memberService: MemberService
  ) {}

  @Delete(':id')
  async leave(@CurrentUser() user: AuthUser, @Param('id', ParseObjectIdPipe) id: string): Promise<void> {
    const member = await this.memberService.findOwn(user.id)
    await this.branchService.leave(id, member.id as string)
  }
}

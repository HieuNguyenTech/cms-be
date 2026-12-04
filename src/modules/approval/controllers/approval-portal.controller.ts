import { Body, Controller, Delete, Get, Param, Post, Query } from '@nestjs/common'
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger'
import type { AuthUser } from '@app/common/auth/auth-user'
import { CurrentUser } from '@app/common/decorators/current-user.decorator'
import { RequirePermissions } from '@app/common/decorators/require-permissions.decorator'
import { Paginated } from '@app/common/pagination/pagination'
import { ParseObjectIdPipe } from '@app/common/validation/parse-object-id.pipe'
import { MEMBER_PERMISSIONS } from '../../member/member.permissions'
import { OwnApprovalQueryDto, SubmitApprovalDto, WithdrawApprovalDto } from '../dto/approval.dto'
import { ApprovalResponse, ApprovalReviewResponse } from '../dto/approval.response'
import { ApprovalType } from '../approval.types'
import { ApprovalService } from '../services/approval.service'

/** The "send for approval" button of members, and what became of their requests. */
@ApiTags('member-portal')
@ApiBearerAuth()
@Controller('member-portal/approvals')
@RequirePermissions(MEMBER_PERMISSIONS.Portal)
export class ApprovalPortalController {
  constructor(private readonly approvalService: ApprovalService) {}

  @Get()
  async list(
    @CurrentUser() user: AuthUser,
    @Query() query: OwnApprovalQueryDto
  ): Promise<Paginated<ApprovalResponse>> {
    return (await this.approvalService.findOwnPage(user.id, query)).map(ApprovalResponse.from)
  }

  @Get('summary')
  summary(@CurrentUser() user: AuthUser): Promise<Partial<Record<ApprovalType, number>>> {
    return this.approvalService.ownSummary(user.id)
  }

  /** What was sent, as it is now, and the history of its requests. */
  @Get(':id/review')
  async review(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseObjectIdPipe) id: string
  ): Promise<ApprovalReviewResponse> {
    const { approval, record, history } = await this.approvalService.ownReview(user.id, id)
    return {
      approval: ApprovalResponse.from(approval),
      record,
      history: history.map((item) => ({ ...ApprovalResponse.from(item), reviewerName: '' }))
    }
  }

  @Post()
  async submit(@CurrentUser() user: AuthUser, @Body() dto: SubmitApprovalDto): Promise<ApprovalResponse> {
    return ApprovalResponse.from(await this.approvalService.submit(user.id, dto.type, dto.targetId, dto.note))
  }

  @Delete(':id')
  withdraw(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseObjectIdPipe) id: string,
    // A request without a body takes it back without a message.
    @Body() dto?: WithdrawApprovalDto
  ): Promise<void> {
    return this.approvalService.withdraw(user.id, id, dto?.note)
  }
}

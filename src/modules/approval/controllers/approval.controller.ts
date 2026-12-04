import { Body, Controller, Get, Param, Patch, Query } from '@nestjs/common'
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger'
import type { AuthUser } from '@app/common/auth/auth-user'
import { CurrentUser } from '@app/common/decorators/current-user.decorator'
import { Paginated } from '@app/common/pagination/pagination'
import { ParseObjectIdPipe } from '@app/common/validation/parse-object-id.pipe'
import { ApprovalType } from '../approval.types'
import { ApprovalQueryDto, DecideApprovalDto } from '../dto/approval.dto'
import { ApprovalResponse, ApprovalReviewResponse } from '../dto/approval.response'
import { ApprovalService } from '../services/approval.service'

/** The requests of members. The permission depends on the type, so the service checks it. */
@ApiTags('approvals')
@ApiBearerAuth()
@Controller('approvals')
export class ApprovalController {
  constructor(private readonly approvalService: ApprovalService) {}

  @Get()
  async list(
    @CurrentUser() user: AuthUser,
    @Query() query: ApprovalQueryDto
  ): Promise<Paginated<ApprovalResponse>> {
    return (await this.approvalService.findPage(user, query)).map(ApprovalResponse.from)
  }

  @Get('summary')
  summary(@CurrentUser() user: AuthUser): Promise<Partial<Record<ApprovalType, number>>> {
    return this.approvalService.summary(user)
  }

  @Get(':id')
  async get(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseObjectIdPipe) id: string
  ): Promise<ApprovalResponse> {
    return ApprovalResponse.from(await this.approvalService.findFor(user, id))
  }

  /** The content that was sent, and the history of its requests. */
  @Get(':id/review')
  async review(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseObjectIdPipe) id: string
  ): Promise<ApprovalReviewResponse> {
    const { approval, record, history, reviewers } = await this.approvalService.review(user, id)
    return {
      approval: ApprovalResponse.from(approval),
      record,
      history: history.map((item) => ({
        ...ApprovalResponse.from(item),
        reviewerName: reviewers.get(item.reviewedBy ?? '') ?? ''
      }))
    }
  }

  @Patch(':id')
  async decide(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseObjectIdPipe) id: string,
    @Body() dto: DecideApprovalDto
  ): Promise<ApprovalResponse> {
    return ApprovalResponse.from(await this.approvalService.decide(user, id, dto.status, dto.reason))
  }
}

import { Body, Controller, Delete, HttpCode, HttpStatus, Param, Patch, Post } from '@nestjs/common'
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger'
import type { AuthUser } from '@app/common/auth/auth-user'
import { CurrentUser } from '@app/common/decorators/current-user.decorator'
import { RequirePermissions } from '@app/common/decorators/require-permissions.decorator'
import { ParseObjectIdPipe } from '@app/common/validation/parse-object-id.pipe'
import { MEMBER_PERMISSIONS } from '../../member/member.permissions'
import { CreatePublishingScheduleDto, UpdatePublishingScheduleDto } from '../dto/publishing.dto'
import { PublishingScheduleResponse } from '../dto/publishing.response'
import { PublishingService } from '../services/publishing.service'

/**
 * Schedules of the signed-in member, for their own records once approved. Each list of the
 * member's records shows its schedules.
 */
@ApiTags('member-portal')
@ApiBearerAuth()
@Controller('member-portal/publishing-schedules')
@RequirePermissions(MEMBER_PERMISSIONS.Portal)
export class PublishingPortalController {
  constructor(private readonly publishing: PublishingService) {}

  @Post()
  async create(
    @CurrentUser() user: AuthUser,
    @Body() dto: CreatePublishingScheduleDto
  ): Promise<PublishingScheduleResponse> {
    return PublishingScheduleResponse.from(await this.publishing.create({ memberUserId: user.id }, dto))
  }

  @Patch(':id')
  async reschedule(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseObjectIdPipe) id: string,
    @Body() dto: UpdatePublishingScheduleDto
  ): Promise<PublishingScheduleResponse> {
    return PublishingScheduleResponse.from(
      await this.publishing.reschedule({ memberUserId: user.id }, id, dto)
    )
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  cancel(@CurrentUser() user: AuthUser, @Param('id', ParseObjectIdPipe) id: string): Promise<void> {
    return this.publishing.cancel({ memberUserId: user.id }, id)
  }
}

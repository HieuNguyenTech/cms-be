import { Body, Controller, Delete, Get, Param, Patch, Post, Query } from '@nestjs/common'
import { ListQueryDto, Paginated } from '@app/common/pagination/pagination'
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger'
import type { AuthUser } from '@app/common/auth/auth-user'
import { CurrentUser } from '@app/common/decorators/current-user.decorator'
import { RequirePermissions } from '@app/common/decorators/require-permissions.decorator'
import { ParseObjectIdPipe } from '@app/common/validation/parse-object-id.pipe'
import { VisibilityDto } from '../../approval/dto/visibility.dto'
import { MEMBER_PERMISSIONS } from '../../member/member.permissions'
import { PublishingType, type RecordSchedule } from '../../publishing/publishing.types'
import { PublishingService } from '../../publishing/services/publishing.service'
import { CreateOwnEventDto, UpdateOwnEventDto } from '../dto/event-portal.dto'
import { EventResponse, EventSummaryResponse } from '../dto/event.response'
import { CalendarEventDocument } from '../schemas/event.schema'
import { EventPortalService } from '../services/event-portal.service'

/** Of the signed-in member. Sent for approval at `member-portal/approvals`. */
@ApiTags('member-portal')
@ApiBearerAuth()
@Controller('member-portal/events')
@RequirePermissions(MEMBER_PERMISSIONS.Portal)
export class EventPortalController {
  constructor(
    private readonly portal: EventPortalService,
    private readonly publishing: PublishingService
  ) {}

  @Get()
  async list(
    @CurrentUser() user: AuthUser,
    @Query() query: ListQueryDto
  ): Promise<Paginated<EventSummaryResponse & { schedule: RecordSchedule | null }>> {
    const page = await this.portal.findPage(user.id, query)
    const ids = page.items.map((event) => event.id as string)
    const schedules = await this.publishing.readSchedules(PublishingType.Event, ids)
    return page.map((event) => ({
      ...EventSummaryResponse.from(event),
      schedule: schedules(event.id as string)
    }))
  }

  @Get(':id')
  async get(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseObjectIdPipe) id: string
  ): Promise<EventResponse> {
    return this.respond(await this.portal.findOne(user.id, id))
  }

  @Post()
  async create(@CurrentUser() user: AuthUser, @Body() dto: CreateOwnEventDto): Promise<EventResponse> {
    return this.respond(await this.portal.create(user.id, dto))
  }

  @Patch(':id')
  async update(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseObjectIdPipe) id: string,
    @Body() dto: UpdateOwnEventDto
  ): Promise<EventResponse> {
    return this.respond(await this.portal.update(user.id, id, dto))
  }

  @Patch(':id/visibility')
  async setVisibility(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseObjectIdPipe) id: string,
    @Body() dto: VisibilityDto
  ): Promise<EventResponse> {
    return this.respond(await this.portal.setVisibility(user.id, id, dto.isPublished))
  }

  @Delete(':id')
  delete(@CurrentUser() user: AuthUser, @Param('id', ParseObjectIdPipe) id: string): Promise<void> {
    return this.portal.delete(user.id, id)
  }

  private async respond(event: CalendarEventDocument): Promise<EventResponse> {
    return EventResponse.fromDetail(event)
  }
}

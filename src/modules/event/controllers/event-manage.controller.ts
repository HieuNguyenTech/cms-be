import { Controller, Get, Param, Query } from '@nestjs/common'
import { ApprovalType } from '../../approval/approval.types'
import { readApprovals, type RecordApproval } from '../../approval/record-approval'
import { ApprovalService } from '../../approval/services/approval.service'
import { PublishingType, type RecordSchedule } from '../../publishing/publishing.types'
import { PublishingService } from '../../publishing/services/publishing.service'
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger'
import { RequirePermissions } from '@app/common/decorators/require-permissions.decorator'
import { ListQueryDto, Paginated } from '@app/common/pagination/pagination'
import { ParseObjectIdPipe } from '@app/common/validation/parse-object-id.pipe'
import { ManageEventQueryDto } from '../dto/event.dto'
import { EventResponse, EventSummaryResponse, SpeakerOptionResponse } from '../dto/event.response'
import { EVENT_PERMISSIONS } from '../event.permissions'
import { EventSpeakerService } from '../services/event-speaker.service'
import { EventService } from '../services/event.service'

/** Reads events in every status, for the CMS. */
@ApiTags('events')
@ApiBearerAuth()
@Controller('events/manage')
@RequirePermissions(EVENT_PERMISSIONS.Manage)
export class EventManageController {
  constructor(
    private readonly eventService: EventService,
    private readonly speakerService: EventSpeakerService,
    private readonly approvals: ApprovalService,
    private readonly publishing: PublishingService
  ) {}

  /** Latest first. */
  @Get()
  async list(
    @Query() query: ManageEventQueryDto
  ): Promise<Paginated<EventSummaryResponse & RecordApproval & { schedule: RecordSchedule | null }>> {
    const page = await this.eventService.findPage(query, -1)
    const [approval, schedules] = await Promise.all([
      readApprovals(this.approvals, ApprovalType.Event, page.items),
      this.publishing.readSchedules(
        PublishingType.Event,
        page.items.map((event) => event.id as string)
      )
    ])
    return page.map((event) => ({
      ...EventSummaryResponse.from(event),
      ...approval(event),
      schedule: schedules(event.id as string)
    }))
  }

  /** The members to pick speakers from. Contact details are left out. */
  @Get('speaker-options')
  async speakerOptions(@Query() query: ListQueryDto): Promise<Paginated<SpeakerOptionResponse>> {
    const page = await this.speakerService.findOptions(query)
    return page.map((option) => SpeakerOptionResponse.fromOption(option))
  }

  @Get(':id')
  async get(@Param('id', ParseObjectIdPipe) id: string): Promise<EventResponse> {
    return EventResponse.fromDetail(await this.eventService.findById(id))
  }
}

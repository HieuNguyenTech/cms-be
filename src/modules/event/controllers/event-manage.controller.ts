import { Controller, Get, Param, Query } from '@nestjs/common'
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
    private readonly speakerService: EventSpeakerService
  ) {}

  /** Latest first. */
  @Get()
  async list(@Query() query: ManageEventQueryDto): Promise<Paginated<EventSummaryResponse>> {
    const page = await this.eventService.findPage(query, -1)
    return page.map((event) => EventSummaryResponse.from(event))
  }

  /** The members to pick speakers from. Contact details are left out. */
  @Get('speaker-options')
  async speakerOptions(@Query() query: ListQueryDto): Promise<Paginated<SpeakerOptionResponse>> {
    const page = await this.speakerService.findOptions(query)
    return page.map((option) => SpeakerOptionResponse.fromOption(option))
  }

  @Get(':id')
  async get(@Param('id', ParseObjectIdPipe) id: string): Promise<EventResponse> {
    const event = await this.eventService.findById(id)
    return EventResponse.fromDetail(await this.eventService.detail(event))
  }
}

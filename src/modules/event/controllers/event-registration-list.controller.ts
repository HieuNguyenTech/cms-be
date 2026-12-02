import { Controller, Get, Query } from '@nestjs/common'
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger'
import { RequirePermissions } from '@app/common/decorators/require-permissions.decorator'
import { ListQueryDto, Paginated } from '@app/common/pagination/pagination'
import { RegistrationEventResponse } from '../dto/event.response'
import { EVENT_PERMISSIONS } from '../event.permissions'
import { EventRegistrationService } from '../services/event-registration.service'

/** Follows who registered. The people of one event are read under that event. */
@ApiTags('events')
@ApiBearerAuth()
@Controller('event-registrations')
export class EventRegistrationListController {
  constructor(private readonly registrationService: EventRegistrationService) {}

  /** Every event, drafts included, latest first, with the seats taken. */
  @Get('events')
  @RequirePermissions(EVENT_PERMISSIONS.RegistrationRead)
  async events(@Query() query: ListQueryDto): Promise<Paginated<RegistrationEventResponse>> {
    const page = await this.registrationService.findEvents(query)
    return page.map((event) => RegistrationEventResponse.from(event))
  }
}

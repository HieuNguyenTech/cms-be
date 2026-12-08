import { Controller, Get, Query } from '@nestjs/common'
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger'
import { RequirePermissions } from '@app/common/decorators/require-permissions.decorator'
import { ListQueryDto, Paginated } from '@app/common/pagination/pagination'
import { AllRegistrationsQueryDto, RegistrationExportQueryDto } from '../dto/event-registration.dto'
import { RegistrationWithEventResponse } from '../dto/event-registration.response'
import { RegistrationEventResponse } from '../dto/event.response'
import { EVENT_PERMISSIONS } from '../event.permissions'
import { EventRegistrationService } from '../services/event-registration.service'

/** Follows who registered, across every event. */
@ApiTags('events')
@ApiBearerAuth()
@Controller('event-registrations')
export class EventRegistrationListController {
  constructor(private readonly registrationService: EventRegistrationService) {}

  /** Every registration, newest first, optionally of one event. */
  @Get()
  @RequirePermissions(EVENT_PERMISSIONS.RegistrationRead)
  async list(@Query() query: AllRegistrationsQueryDto): Promise<Paginated<RegistrationWithEventResponse>> {
    const page = await this.registrationService.findAll(query)
    return page.map((registration) => RegistrationWithEventResponse.fromWithEvent(registration))
  }

  /** Every matching registration, unpaged, for a spreadsheet. */
  @Get('export')
  @RequirePermissions(EVENT_PERMISSIONS.RegistrationRead)
  async export(@Query() query: RegistrationExportQueryDto): Promise<RegistrationWithEventResponse[]> {
    const registrations = await this.registrationService.findForExport(query)
    return registrations.map((registration) => RegistrationWithEventResponse.fromWithEvent(registration))
  }

  /** Every event, drafts included, latest first, with the seats taken. */
  @Get('events')
  @RequirePermissions(EVENT_PERMISSIONS.RegistrationRead)
  async events(@Query() query: ListQueryDto): Promise<Paginated<RegistrationEventResponse>> {
    const page = await this.registrationService.findEvents(query)
    return page.map((event) => RegistrationEventResponse.from(event))
  }
}

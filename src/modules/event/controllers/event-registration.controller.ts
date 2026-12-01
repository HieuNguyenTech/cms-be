import { Body, Controller, Delete, Get, Param, Patch, Post, Query } from '@nestjs/common'
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger'
import { minutes, Throttle } from '@nestjs/throttler'
import { Public } from '@app/common/decorators/public.decorator'
import { RequirePermissions } from '@app/common/decorators/require-permissions.decorator'
import { Paginated } from '@app/common/pagination/pagination'
import { ParseObjectIdPipe } from '@app/common/validation/parse-object-id.pipe'
import {
  CreateEventRegistrationDto,
  EventRegistrationQueryDto,
  UpdateEventRegistrationDto
} from '../dto/event-registration.dto'
import { EventRegistrationResponse } from '../dto/event-registration.response'
import { EVENT_PERMISSIONS } from '../event.permissions'
import { EventRegistrationService } from '../services/event-registration.service'

@ApiTags('events')
@Controller('events/:eventId/registrations')
export class EventRegistrationController {
  constructor(private readonly registrationService: EventRegistrationService) {}

  @Public()
  @Throttle({ default: { ttl: minutes(1), limit: 5 } })
  @Post()
  async register(
    @Param('eventId', ParseObjectIdPipe) eventId: string,
    @Body() dto: CreateEventRegistrationDto
  ): Promise<EventRegistrationResponse> {
    return EventRegistrationResponse.from(await this.registrationService.register(eventId, dto))
  }

  @ApiBearerAuth()
  @Get()
  @RequirePermissions(EVENT_PERMISSIONS.RegistrationRead)
  async list(
    @Param('eventId', ParseObjectIdPipe) eventId: string,
    @Query() query: EventRegistrationQueryDto
  ): Promise<Paginated<EventRegistrationResponse>> {
    const page = await this.registrationService.findPage(eventId, query)
    return page.map((registration) => EventRegistrationResponse.from(registration))
  }

  @ApiBearerAuth()
  @Patch(':id')
  @RequirePermissions(EVENT_PERMISSIONS.RegistrationManage)
  async update(
    @Param('eventId', ParseObjectIdPipe) eventId: string,
    @Param('id', ParseObjectIdPipe) id: string,
    @Body() dto: UpdateEventRegistrationDto
  ): Promise<EventRegistrationResponse> {
    return EventRegistrationResponse.from(await this.registrationService.update(eventId, id, dto))
  }

  @ApiBearerAuth()
  @Delete(':id')
  @RequirePermissions(EVENT_PERMISSIONS.RegistrationManage)
  delete(
    @Param('eventId', ParseObjectIdPipe) eventId: string,
    @Param('id', ParseObjectIdPipe) id: string
  ): Promise<void> {
    return this.registrationService.delete(eventId, id)
  }
}

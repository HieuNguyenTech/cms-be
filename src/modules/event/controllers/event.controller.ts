import { Body, Controller, Delete, Get, Param, ParseEnumPipe, Patch, Post, Query, Res } from '@nestjs/common'
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger'
import { FastifyReply } from 'fastify'
import { Public } from '@app/common/decorators/public.decorator'
import { RequirePermissions } from '@app/common/decorators/require-permissions.decorator'
import { Paginated } from '@app/common/pagination/pagination'
import { ParseObjectIdPipe } from '@app/common/validation/parse-object-id.pipe'
import { CalendarQueryDto, CreateEventDto, EventQueryDto, UpdateEventDto } from '../dto/event.dto'
import { EventResponse, EventSummaryResponse } from '../dto/event.response'
import { EVENT_PERMISSIONS } from '../event.permissions'
import { CalendarEventDocument, EventStatus } from '../schemas/event.schema'
import { toCalendarFile } from '../services/event-calendar'
import { EventService } from '../services/event.service'

const LANGUAGES = { vi: 'vi', en: 'en' } as const

/** Reading here shows published events only. Drafts are read through `events/manage`. */
@ApiTags('events')
@Controller('events')
export class EventController {
  constructor(private readonly eventService: EventService) {}

  /** Earliest first. */
  @Public()
  @Get()
  async list(@Query() query: EventQueryDto): Promise<Paginated<EventSummaryResponse>> {
    const page = await this.eventService.findPage({ ...query, status: EventStatus.Published }, 1)
    return page.map((event) => EventSummaryResponse.from(event))
  }

  @Public()
  @Get('by-slug/:lang/:slug')
  async getBySlug(
    @Param('lang', new ParseEnumPipe(LANGUAGES)) lang: 'vi' | 'en',
    @Param('slug') slug: string
  ): Promise<EventResponse> {
    return this.respond(await this.eventService.findPublishedBySlug(lang, slug))
  }

  @Public()
  @Get(':id')
  async get(@Param('id', ParseObjectIdPipe) id: string): Promise<EventResponse> {
    return this.respond(await this.eventService.findPublishedById(id))
  }

  /** "Add to calendar". */
  @Public()
  @Get(':id/calendar.ics')
  async calendar(
    @Param('id', ParseObjectIdPipe) id: string,
    @Query() { lang }: CalendarQueryDto,
    @Res() reply: FastifyReply
  ): Promise<FastifyReply> {
    const event = await this.eventService.findPublishedById(id)
    return reply
      .code(200)
      .type('text/calendar; charset=utf-8')
      .header('Content-Disposition', `attachment; filename="${event.slug[lang]}.ics"`)
      .send(toCalendarFile(event, lang))
  }

  @ApiBearerAuth()
  @Post()
  @RequirePermissions(EVENT_PERMISSIONS.Manage)
  async create(@Body() dto: CreateEventDto): Promise<EventResponse> {
    return this.respond(await this.eventService.create(dto))
  }

  @ApiBearerAuth()
  @Patch(':id')
  @RequirePermissions(EVENT_PERMISSIONS.Manage)
  async update(
    @Param('id', ParseObjectIdPipe) id: string,
    @Body() dto: UpdateEventDto
  ): Promise<EventResponse> {
    return this.respond(await this.eventService.update(id, dto))
  }

  @ApiBearerAuth()
  @Delete(':id')
  @RequirePermissions(EVENT_PERMISSIONS.Manage)
  delete(@Param('id', ParseObjectIdPipe) id: string): Promise<void> {
    return this.eventService.delete(id)
  }

  private async respond(event: CalendarEventDocument): Promise<EventResponse> {
    return EventResponse.fromDetail(await this.eventService.detail(event))
  }
}

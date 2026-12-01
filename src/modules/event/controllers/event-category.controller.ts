import { Body, Controller, Delete, Get, Param, Patch, Post } from '@nestjs/common'
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger'
import { Public } from '@app/common/decorators/public.decorator'
import { RequirePermissions } from '@app/common/decorators/require-permissions.decorator'
import { ParseObjectIdPipe } from '@app/common/validation/parse-object-id.pipe'
import { CreateEventCategoryDto, UpdateEventCategoryDto } from '../dto/event-category.dto'
import { EventCategoryResponse } from '../dto/event-category.response'
import { EVENT_PERMISSIONS } from '../event.permissions'
import { EventCategoryService } from '../services/event-category.service'

@ApiTags('events')
@Controller('event-categories')
export class EventCategoryController {
  constructor(private readonly categoryService: EventCategoryService) {}

  @Public()
  @Get()
  async list(): Promise<EventCategoryResponse[]> {
    return (await this.categoryService.findAll()).map(EventCategoryResponse.from)
  }

  @Public()
  @Get(':id')
  async get(@Param('id', ParseObjectIdPipe) id: string): Promise<EventCategoryResponse> {
    return EventCategoryResponse.from(await this.categoryService.findById(id))
  }

  @ApiBearerAuth()
  @Post()
  @RequirePermissions(EVENT_PERMISSIONS.Manage)
  async create(@Body() dto: CreateEventCategoryDto): Promise<EventCategoryResponse> {
    return EventCategoryResponse.from(await this.categoryService.create(dto))
  }

  @ApiBearerAuth()
  @Patch(':id')
  @RequirePermissions(EVENT_PERMISSIONS.Manage)
  async update(
    @Param('id', ParseObjectIdPipe) id: string,
    @Body() dto: UpdateEventCategoryDto
  ): Promise<EventCategoryResponse> {
    return EventCategoryResponse.from(await this.categoryService.update(id, dto))
  }

  @ApiBearerAuth()
  @Delete(':id')
  @RequirePermissions(EVENT_PERMISSIONS.Manage)
  delete(@Param('id', ParseObjectIdPipe) id: string): Promise<void> {
    return this.categoryService.delete(id)
  }
}

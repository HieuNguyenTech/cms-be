import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Query
} from '@nestjs/common'
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger'
import type { AuthUser } from '@app/common/auth/auth-user'
import { CurrentUser } from '@app/common/decorators/current-user.decorator'
import { Paginated } from '@app/common/pagination/pagination'
import { ParseObjectIdPipe } from '@app/common/validation/parse-object-id.pipe'
import {
  CreatePublishingScheduleDto,
  PublishingScheduleQueryDto,
  UpdatePublishingScheduleDto
} from '../dto/publishing.dto'
import { PublishingScheduleResponse } from '../dto/publishing.response'
import { PublishingService } from '../services/publishing.service'

/** Schedules to publish or hide records. The permission depends on the type, so the service checks it. */
@ApiTags('publishing')
@ApiBearerAuth()
@Controller('publishing/schedules')
export class PublishingController {
  constructor(private readonly publishing: PublishingService) {}

  @Get()
  async list(
    @CurrentUser() user: AuthUser,
    @Query() query: PublishingScheduleQueryDto
  ): Promise<Paginated<PublishingScheduleResponse>> {
    return (await this.publishing.findPage(user, query)).map(PublishingScheduleResponse.from)
  }

  @Get(':id')
  async get(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseObjectIdPipe) id: string
  ): Promise<PublishingScheduleResponse> {
    return PublishingScheduleResponse.from(await this.publishing.findFor({ office: user }, id))
  }

  @Post()
  async create(
    @CurrentUser() user: AuthUser,
    @Body() dto: CreatePublishingScheduleDto
  ): Promise<PublishingScheduleResponse> {
    return PublishingScheduleResponse.from(await this.publishing.create({ office: user }, dto))
  }

  @Patch(':id')
  async reschedule(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseObjectIdPipe) id: string,
    @Body() dto: UpdatePublishingScheduleDto
  ): Promise<PublishingScheduleResponse> {
    return PublishingScheduleResponse.from(await this.publishing.reschedule({ office: user }, id, dto))
  }

  @Post(':id/retry')
  @HttpCode(HttpStatus.OK)
  async retry(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseObjectIdPipe) id: string
  ): Promise<PublishingScheduleResponse> {
    return PublishingScheduleResponse.from(await this.publishing.retry({ office: user }, id))
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  cancel(@CurrentUser() user: AuthUser, @Param('id', ParseObjectIdPipe) id: string): Promise<void> {
    return this.publishing.cancel({ office: user }, id)
  }
}

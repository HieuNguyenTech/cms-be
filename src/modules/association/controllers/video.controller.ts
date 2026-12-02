import { Body, Controller, Delete, Get, Param, Patch, Post } from '@nestjs/common'
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger'
import { Public } from '@app/common/decorators/public.decorator'
import { RequirePermissions } from '@app/common/decorators/require-permissions.decorator'
import { ParseObjectIdPipe } from '@app/common/validation/parse-object-id.pipe'
import { ASSOCIATION_PERMISSIONS } from '../association.permissions'
import { CreateVideoDto, UpdateVideoDto } from '../dto/video.dto'
import { VideoResponse } from '../dto/video.response'
import { VideoService } from '../services/video.service'

@ApiTags('association')
@Controller('association/videos')
export class VideoController {
  constructor(private readonly videoService: VideoService) {}

  @Public()
  @Get()
  async list(): Promise<VideoResponse[]> {
    return (await this.videoService.findAll()).map(VideoResponse.from)
  }

  @Public()
  @Get(':id')
  async get(@Param('id', ParseObjectIdPipe) id: string): Promise<VideoResponse> {
    return VideoResponse.from(await this.videoService.findById(id))
  }

  @ApiBearerAuth()
  @Post()
  @RequirePermissions(ASSOCIATION_PERMISSIONS.Manage)
  async create(@Body() dto: CreateVideoDto): Promise<VideoResponse> {
    return VideoResponse.from(await this.videoService.create(dto))
  }

  @ApiBearerAuth()
  @Patch(':id')
  @RequirePermissions(ASSOCIATION_PERMISSIONS.Manage)
  async update(
    @Param('id', ParseObjectIdPipe) id: string,
    @Body() dto: UpdateVideoDto
  ): Promise<VideoResponse> {
    return VideoResponse.from(await this.videoService.update(id, dto))
  }

  @ApiBearerAuth()
  @Delete(':id')
  @RequirePermissions(ASSOCIATION_PERMISSIONS.Manage)
  delete(@Param('id', ParseObjectIdPipe) id: string): Promise<void> {
    return this.videoService.delete(id)
  }
}

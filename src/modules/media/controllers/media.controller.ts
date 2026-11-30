import { Body, Controller, Delete, Get, Param, Post, Res } from '@nestjs/common'
import { ApiBearerAuth, ApiBody, ApiTags } from '@nestjs/swagger'
import { FastifyReply } from 'fastify'
import { RequirePermissions } from '@app/common/decorators/require-permissions.decorator'
import { Public } from '@app/common/decorators/public.decorator'
import { ParseObjectIdPipe } from '@app/common/validation/parse-object-id.pipe'
import { MEDIA_PERMISSIONS } from '../media.permissions'
import { UploadMediaDto } from '../dto/media.dto'
import { MediaResponse } from '../dto/media.response'
import { MediaService } from '../services/media.service'

@ApiTags('media')
@Controller('media')
export class MediaController {
  constructor(private readonly mediaService: MediaService) {}

  @ApiBearerAuth()
  @Post()
  @RequirePermissions(MEDIA_PERMISSIONS.Manage)
  @ApiBody({ type: UploadMediaDto })
  async upload(@Body() dto: UploadMediaDto): Promise<MediaResponse> { return MediaResponse.from(await this.mediaService.upload(dto)) }

  @Get()
  @RequirePermissions(MEDIA_PERMISSIONS.Read)
  async list(): Promise<MediaResponse[]> { return (await this.mediaService.findAll()).map(MediaResponse.from) }

  @Get(':id/file')
  @Public()
  async file(@Param('id', ParseObjectIdPipe) id: string, @Res() reply: FastifyReply): Promise<FastifyReply> {
    const media = await this.mediaService.findById(id)
    return reply
      .code(200)
      .type(media.mimeType)
      .header('Cache-Control', 'public, max-age=31536000, immutable')
      .header('Cross-Origin-Resource-Policy', 'cross-origin')
      .header('Content-Disposition', `inline; filename="${media.originalName.replaceAll('"', '')}"`)
      .send(this.mediaService.stream(media))
  }

  @ApiBearerAuth()
  @Delete(':id')
  @RequirePermissions(MEDIA_PERMISSIONS.Manage)
  async remove(@Param('id', ParseObjectIdPipe) id: string): Promise<void> { return this.mediaService.remove(id) }
}

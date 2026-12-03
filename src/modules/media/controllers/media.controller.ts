import { BadRequestException, Body, Inject, Controller, Delete, Get, Param, Post, Query, Req, Res } from '@nestjs/common'
import { ApiBearerAuth, ApiBody, ApiTags } from '@nestjs/swagger'
import { FastifyReply, FastifyRequest } from 'fastify'
import { RequirePermissions } from '@app/common/decorators/require-permissions.decorator'
import { Public } from '@app/common/decorators/public.decorator'
import { ListQueryDto, Paginated } from '@app/common/pagination/pagination'
import { ParseObjectIdPipe } from '@app/common/validation/parse-object-id.pipe'
import { MEDIA_PERMISSIONS } from '../media.permissions'
import { UploadMediaDto } from '../dto/media.dto'
import { StartVideoUploadDto, VideoChunkDto } from '../dto/video-upload.dto'
import { MediaResponse } from '../dto/media.response'
import { APP_CONFIG, AppConfig } from '@app/config/app-config'
import { MediaService } from '../services/media.service'

/**
 * `Content-Disposition` for showing a file in the browser. A header holds only plain characters,
 * so a name with accents (`Báo cáo.pdf`) goes as a plain fallback plus the encoded real name.
 */
function inlineDisposition(name: string): string {
  const plain = name.replace(/[^\x20-\x7e]/g, '_').replace(/["\\]/g, '')
  return `inline; filename="${plain}"; filename*=UTF-8''${encodeURIComponent(name).replace(/['()*]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`)}`
}

@ApiTags('media')
@Controller('media')
export class MediaController {
  constructor(
    private readonly mediaService: MediaService,
    @Inject(APP_CONFIG) private readonly config: AppConfig
  ) {}

  @ApiBearerAuth()
  @Post()
  @RequirePermissions(MEDIA_PERMISSIONS.Manage)
  @ApiBody({ type: UploadMediaDto })
  async upload(@Body() dto: UploadMediaDto): Promise<MediaResponse> {
    return MediaResponse.from(await this.mediaService.upload(dto))
  }

  /** A video or a PDF is too big for one request: it is opened, sent in chunks, then closed. */
  @ApiBearerAuth()
  @Post('large')
  @RequirePermissions(MEDIA_PERMISSIONS.Manage)
  async startLarge(@Body() dto: StartVideoUploadDto): Promise<{ uploadId: string }> {
    if (!/^(video\/(mp4|webm|ogg|quicktime)|application\/(pdf|msword|vnd\.openxmlformats-officedocument\.wordprocessingml\.document))$/.test(dto.mimeType)) {
      throw new BadRequestException('Only MP4, WebM, OGG or MOV videos, PDF and Word files can be uploaded')
    }
    return { uploadId: await this.mediaService.startVideoUpload(dto) }
  }

  @ApiBearerAuth()
  @Post('large/:uploadId/chunk')
  @RequirePermissions(MEDIA_PERMISSIONS.Manage)
  async largeChunk(@Param('uploadId') uploadId: string, @Body() dto: VideoChunkDto): Promise<{ received: number }> {
    return { received: await this.mediaService.appendVideoChunk(uploadId, dto) }
  }

  @ApiBearerAuth()
  @Post('large/:uploadId/finish')
  @RequirePermissions(MEDIA_PERMISSIONS.Manage)
  async finishLarge(@Param('uploadId') uploadId: string): Promise<MediaResponse> {
    return MediaResponse.from(await this.mediaService.finishVideoUpload(uploadId))
  }

  @ApiBearerAuth()
  @Get()
  @RequirePermissions(MEDIA_PERMISSIONS.Read)
  async list(@Query() query: ListQueryDto): Promise<Paginated<MediaResponse>> {
    return (await this.mediaService.findPage(query)).map(MediaResponse.from)
  }

  @Get(':id/file')
  @Public()
  async file(
    @Param('id', ParseObjectIdPipe) id: string,
    @Req() request: FastifyRequest,
    @Res() reply: FastifyReply
  ): Promise<FastifyReply> {
    const media = await this.mediaService.findById(id)
    // The website reads a PDF in a frame, which the default security headers would refuse.
    if (media.mimeType === 'application/pdf') {
      void reply.removeHeader('x-frame-options')
      void reply.header('Content-Security-Policy', `frame-ancestors 'self' ${this.config.corsOrigins.join(' ')}`.trim())
    }
    // A video is played and sought in parts, so honour `Range: bytes=from-to`.
    const range = /^bytes=(\d*)-(\d*)$/.exec(request.headers.range ?? '')
    if (range && media.size > 0) {
      const last = media.size - 1
      const from = range[1] === '' ? Math.max(0, media.size - Number(range[2])) : Number(range[1])
      const to = range[1] === '' || range[2] === '' ? last : Math.min(Number(range[2]), last)
      if (from > to || from > last) {
        return reply.code(416).header('Content-Range', `bytes */${media.size}`).send()
      }
      return reply
        .code(206)
        .type(media.mimeType)
        .header('Accept-Ranges', 'bytes')
        .header('Content-Range', `bytes ${from}-${to}/${media.size}`)
        .header('Content-Length', to - from + 1)
        .header('Cross-Origin-Resource-Policy', 'cross-origin')
        .send(this.mediaService.stream(media, { start: from, end: to }))
    }
    return reply
      .code(200)
      .header('Accept-Ranges', 'bytes')
      .type(media.mimeType)
      .header('Cache-Control', 'public, max-age=31536000, immutable')
      .header('Cross-Origin-Resource-Policy', 'cross-origin')
      .header('Content-Length', media.size)
      .header('Content-Disposition', inlineDisposition(media.originalName))
      .send(this.mediaService.stream(media))
  }

  @ApiBearerAuth()
  @Delete(':id')
  @RequirePermissions(MEDIA_PERMISSIONS.Manage)
  async remove(@Param('id', ParseObjectIdPipe) id: string): Promise<void> {
    return this.mediaService.remove(id)
  }
}

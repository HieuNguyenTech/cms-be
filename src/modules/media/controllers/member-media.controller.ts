import { parse } from 'node:path'
import { BadRequestException, Body, Controller, Post } from '@nestjs/common'
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger'
import { minutes, Throttle } from '@nestjs/throttler'
import type { AuthUser } from '@app/common/auth/auth-user'
import { CurrentUser } from '@app/common/decorators/current-user.decorator'
import { RequirePermissions } from '@app/common/decorators/require-permissions.decorator'
import { MEMBER_PERMISSIONS } from '../../member/member.permissions'
import { MemberUploadDto } from '../dto/member-upload.dto'
import { MediaResponse } from '../dto/media.response'
import { detectMemberFile, MEMBER_UPLOAD_LIMIT } from '../member-file-type'
import { MediaService } from '../services/media.service'

/** The images and files that members put into what they write. */
@ApiTags('member-portal')
@ApiBearerAuth()
@Controller('member-portal/media')
@RequirePermissions(MEMBER_PERMISSIONS.Portal)
export class MemberMediaController {
  constructor(private readonly mediaService: MediaService) {}

  @Post()
  @Throttle({ default: { ttl: minutes(1), limit: 30 } })
  async upload(@CurrentUser() user: AuthUser, @Body() dto: MemberUploadDto): Promise<MediaResponse> {
    const content = Buffer.from(dto.data, 'base64')
    if (content.length > MEMBER_UPLOAD_LIMIT) throw new BadRequestException('The file is larger than 5 MB')
    const type = detectMemberFile(content)
    if (!type) throw new BadRequestException('Only JPEG, PNG, WebP, GIF images and PDF files can be uploaded')
    return MediaResponse.from(
      await this.mediaService.upload({
        filename: `${parse(dto.filename).name || 'file'}${type.extension}`,
        mimeType: type.mimeType,
        data: dto.data,
        folder: `members/${user.id}`
      })
    )
  }
}

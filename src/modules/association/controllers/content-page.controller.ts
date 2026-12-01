import { Body, Controller, Get, Param, Put } from '@nestjs/common'
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger'
import { Public } from '@app/common/decorators/public.decorator'
import { RequirePermissions } from '@app/common/decorators/require-permissions.decorator'
import { ASSOCIATION_PERMISSIONS } from '../association.permissions'
import { SaveContentPageDto } from '../dto/content-page.dto'
import { ContentPageResponse } from '../dto/content-page.response'
import { ContentPageService } from '../services/content-page.service'

@ApiTags('association')
@Controller('association/pages')
export class ContentPageController {
  constructor(private readonly pageService: ContentPageService) {}

  @Public()
  @Get(':key')
  async get(@Param('key') key: string): Promise<ContentPageResponse> {
    return ContentPageResponse.from(key, await this.pageService.findByKey(key))
  }

  @ApiBearerAuth()
  @Put(':key')
  @RequirePermissions(ASSOCIATION_PERMISSIONS.Manage)
  async save(@Param('key') key: string, @Body() dto: SaveContentPageDto): Promise<ContentPageResponse> {
    return ContentPageResponse.from(key, await this.pageService.save(key, dto))
  }
}

import { Body, Controller, Delete, Get, Param, Patch, Post } from '@nestjs/common'
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger'
import { Public } from '@app/common/decorators/public.decorator'
import { RequirePermissions } from '@app/common/decorators/require-permissions.decorator'
import { ParseObjectIdPipe } from '@app/common/validation/parse-object-id.pipe'
import { ASSOCIATION_PERMISSIONS } from '../association.permissions'
import { CreateBannerDto, UpdateBannerDto } from '../dto/banner.dto'
import { BannerResponse } from '../dto/banner.response'
import { BannerService } from '../services/banner.service'

@ApiTags('association')
@Controller('association/banners')
export class BannerController {
  constructor(private readonly bannerService: BannerService) {}

  @Public()
  @Get()
  async list(): Promise<BannerResponse[]> {
    return (await this.bannerService.findAll()).map(BannerResponse.from)
  }

  @Public()
  @Get(':id')
  async get(@Param('id', ParseObjectIdPipe) id: string): Promise<BannerResponse> {
    return BannerResponse.from(await this.bannerService.findById(id))
  }

  @ApiBearerAuth()
  @Post()
  @RequirePermissions(ASSOCIATION_PERMISSIONS.Manage)
  async create(@Body() dto: CreateBannerDto): Promise<BannerResponse> {
    return BannerResponse.from(await this.bannerService.create(dto))
  }

  @ApiBearerAuth()
  @Patch(':id')
  @RequirePermissions(ASSOCIATION_PERMISSIONS.Manage)
  async update(
    @Param('id', ParseObjectIdPipe) id: string,
    @Body() dto: UpdateBannerDto
  ): Promise<BannerResponse> {
    return BannerResponse.from(await this.bannerService.update(id, dto))
  }

  @ApiBearerAuth()
  @Delete(':id')
  @RequirePermissions(ASSOCIATION_PERMISSIONS.Manage)
  delete(@Param('id', ParseObjectIdPipe) id: string): Promise<void> {
    return this.bannerService.delete(id)
  }
}

import { Body, Controller, Delete, Get, Param, Patch, Post } from '@nestjs/common'
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger'
import { Public } from '@app/common/decorators/public.decorator'
import { RequirePermissions } from '@app/common/decorators/require-permissions.decorator'
import { ParseObjectIdPipe } from '@app/common/validation/parse-object-id.pipe'
import { ASSOCIATION_PERMISSIONS } from '../association.permissions'
import { CreateGalleryImageDto, UpdateGalleryImageDto } from '../dto/gallery-image.dto'
import { GalleryImageResponse } from '../dto/gallery-image.response'
import { GalleryImageService } from '../services/gallery-image.service'

@ApiTags('association')
@Controller('association/gallery')
export class GalleryImageController {
  constructor(private readonly galleryService: GalleryImageService) {}

  @Public()
  @Get()
  async list(): Promise<GalleryImageResponse[]> {
    return (await this.galleryService.findAll()).map(GalleryImageResponse.from)
  }

  @Public()
  @Get(':id')
  async get(@Param('id', ParseObjectIdPipe) id: string): Promise<GalleryImageResponse> {
    return GalleryImageResponse.from(await this.galleryService.findById(id))
  }

  @ApiBearerAuth()
  @Post()
  @RequirePermissions(ASSOCIATION_PERMISSIONS.Manage)
  async create(@Body() dto: CreateGalleryImageDto): Promise<GalleryImageResponse> {
    return GalleryImageResponse.from(await this.galleryService.create(dto))
  }

  @ApiBearerAuth()
  @Patch(':id')
  @RequirePermissions(ASSOCIATION_PERMISSIONS.Manage)
  async update(
    @Param('id', ParseObjectIdPipe) id: string,
    @Body() dto: UpdateGalleryImageDto
  ): Promise<GalleryImageResponse> {
    return GalleryImageResponse.from(await this.galleryService.update(id, dto))
  }

  @ApiBearerAuth()
  @Delete(':id')
  @RequirePermissions(ASSOCIATION_PERMISSIONS.Manage)
  delete(@Param('id', ParseObjectIdPipe) id: string): Promise<void> {
    return this.galleryService.delete(id)
  }
}

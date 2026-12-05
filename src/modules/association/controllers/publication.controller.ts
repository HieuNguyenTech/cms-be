import { Body, Controller, Delete, Get, Param, Patch, Post, Query } from '@nestjs/common'
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger'
import { Public } from '@app/common/decorators/public.decorator'
import { RequirePermissions } from '@app/common/decorators/require-permissions.decorator'
import { ListQueryDto, Paginated } from '@app/common/pagination/pagination'
import { ParseObjectIdPipe } from '@app/common/validation/parse-object-id.pipe'
import { ASSOCIATION_PERMISSIONS } from '../association.permissions'
import { CreatePublicationDto, UpdatePublicationDto } from '../dto/publication.dto'
import { PublicationResponse } from '../dto/publication.response'
import { PublicationService } from '../services/publication.service'

@ApiTags('association')
@Controller('association/publications')
export class PublicationController {
  constructor(private readonly publicationService: PublicationService) {}

  @Public()
  @Get()
  async list(): Promise<PublicationResponse[]> {
    return (await this.publicationService.findAll()).map(PublicationResponse.from)
  }

  @Public()
  @Get('search')
  async search(@Query() query: ListQueryDto): Promise<Paginated<PublicationResponse>> {
    return (await this.publicationService.search(query)).map(PublicationResponse.from)
  }

  @Public()
  @Get('slug/:slug')
  async getBySlug(@Param('slug') slug: string): Promise<PublicationResponse> {
    return PublicationResponse.from(await this.publicationService.findBySlug(slug))
  }

  @Public()
  @Get(':id')
  async get(@Param('id', ParseObjectIdPipe) id: string): Promise<PublicationResponse> {
    return PublicationResponse.from(await this.publicationService.findById(id))
  }

  @ApiBearerAuth()
  @Post()
  @RequirePermissions(ASSOCIATION_PERMISSIONS.Manage)
  async create(@Body() dto: CreatePublicationDto): Promise<PublicationResponse> {
    return PublicationResponse.from(await this.publicationService.create(dto))
  }

  @ApiBearerAuth()
  @Patch(':id')
  @RequirePermissions(ASSOCIATION_PERMISSIONS.Manage)
  async update(
    @Param('id', ParseObjectIdPipe) id: string,
    @Body() dto: UpdatePublicationDto
  ): Promise<PublicationResponse> {
    return PublicationResponse.from(await this.publicationService.update(id, dto))
  }

  @ApiBearerAuth()
  @Delete(':id')
  @RequirePermissions(ASSOCIATION_PERMISSIONS.Manage)
  delete(@Param('id', ParseObjectIdPipe) id: string): Promise<void> {
    return this.publicationService.delete(id)
  }
}

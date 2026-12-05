import { Body, Controller, Delete, Get, Param, Patch, Post, Query } from '@nestjs/common'
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger'
import { Public } from '@app/common/decorators/public.decorator'
import { RequirePermissions } from '@app/common/decorators/require-permissions.decorator'
import { ListQueryDto, Paginated } from '@app/common/pagination/pagination'
import { ParseObjectIdPipe } from '@app/common/validation/parse-object-id.pipe'
import { CreateLegalDocumentDto, UpdateLegalDocumentDto } from '../dto/legal-document.dto'
import { LegalDocumentResponse } from '../dto/legal-document.response'
import { LEGAL_PERMISSIONS } from '../legal.permissions'
import { LegalDocumentService } from '../services/legal-document.service'

@ApiTags('legal')
@Controller('legal/documents')
export class LegalDocumentController {
  constructor(private readonly legalService: LegalDocumentService) {}

  @Public()
  @Get()
  async list(): Promise<LegalDocumentResponse[]> {
    return (await this.legalService.findAll()).map(LegalDocumentResponse.from)
  }

  @Public()
  @Get('search')
  async search(@Query() query: ListQueryDto): Promise<Paginated<LegalDocumentResponse>> {
    return (await this.legalService.search(query)).map(LegalDocumentResponse.from)
  }

  @Public()
  @Get('slug/:slug')
  async getBySlug(@Param('slug') slug: string): Promise<LegalDocumentResponse> {
    return LegalDocumentResponse.from(await this.legalService.findBySlug(slug))
  }

  @Public()
  @Get(':id')
  async get(@Param('id', ParseObjectIdPipe) id: string): Promise<LegalDocumentResponse> {
    return LegalDocumentResponse.from(await this.legalService.findById(id))
  }

  @ApiBearerAuth()
  @Post()
  @RequirePermissions(LEGAL_PERMISSIONS.Manage)
  async create(@Body() dto: CreateLegalDocumentDto): Promise<LegalDocumentResponse> {
    return LegalDocumentResponse.from(await this.legalService.create(dto))
  }

  @ApiBearerAuth()
  @Patch(':id')
  @RequirePermissions(LEGAL_PERMISSIONS.Manage)
  async update(
    @Param('id', ParseObjectIdPipe) id: string,
    @Body() dto: UpdateLegalDocumentDto
  ): Promise<LegalDocumentResponse> {
    return LegalDocumentResponse.from(await this.legalService.update(id, dto))
  }

  @ApiBearerAuth()
  @Delete(':id')
  @RequirePermissions(LEGAL_PERMISSIONS.Manage)
  delete(@Param('id', ParseObjectIdPipe) id: string): Promise<void> {
    return this.legalService.delete(id)
  }
}

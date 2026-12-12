import { Body, Controller, Delete, Get, Param, Patch, Post, Query } from '@nestjs/common'
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger'
import { Public } from '@app/common/decorators/public.decorator'
import { RequirePermissions } from '@app/common/decorators/require-permissions.decorator'
import { ParseObjectIdPipe } from '@app/common/validation/parse-object-id.pipe'
import { ASSOCIATION_PERMISSIONS } from '../association.permissions'
import { CreateLogoDto, UpdateLogoDto } from '../dto/logo.dto'
import { LogoResponse } from '../dto/logo.response'
import { LogoKind } from '../schemas/logo.schema'
import { LogoService } from '../services/logo.service'

@ApiTags('association')
@Controller('association/logos')
export class LogoController {
  constructor(private readonly logoService: LogoService) {}

  @Public()
  @Get()
  async list(@Query('kind') kind?: string): Promise<LogoResponse[]> {
    const filter = kind === 'link' || kind === 'carousel' ? (kind as LogoKind) : undefined
    return (await this.logoService.findAll(filter)).map(LogoResponse.from)
  }

  @Public()
  @Get(':id')
  async get(@Param('id', ParseObjectIdPipe) id: string): Promise<LogoResponse> {
    return LogoResponse.from(await this.logoService.findById(id))
  }

  @ApiBearerAuth()
  @Post()
  @RequirePermissions(ASSOCIATION_PERMISSIONS.Manage)
  async create(@Body() dto: CreateLogoDto): Promise<LogoResponse> {
    return LogoResponse.from(await this.logoService.create(dto))
  }

  @ApiBearerAuth()
  @Patch(':id')
  @RequirePermissions(ASSOCIATION_PERMISSIONS.Manage)
  async update(
    @Param('id', ParseObjectIdPipe) id: string,
    @Body() dto: UpdateLogoDto
  ): Promise<LogoResponse> {
    return LogoResponse.from(await this.logoService.update(id, dto))
  }

  @ApiBearerAuth()
  @Delete(':id')
  @RequirePermissions(ASSOCIATION_PERMISSIONS.Manage)
  delete(@Param('id', ParseObjectIdPipe) id: string): Promise<void> {
    return this.logoService.delete(id)
  }
}

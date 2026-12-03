import { Body, Controller, Get, Param, Put } from '@nestjs/common'
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger'
import { Public } from '@app/common/decorators/public.decorator'
import { RequirePermissions } from '@app/common/decorators/require-permissions.decorator'
import { ASSOCIATION_PERMISSIONS } from '../association.permissions'
import { SaveProcedurePageDto } from '../dto/procedure-page.dto'
import { ProcedurePageResponse } from '../dto/procedure-page.response'
import { ProcedurePageService } from '../services/procedure-page.service'

@ApiTags('association')
@Controller('association/procedures')
export class ProcedurePageController {
  constructor(private readonly procedureService: ProcedurePageService) {}

  @Public()
  @Get(':key')
  async get(@Param('key') key: string): Promise<ProcedurePageResponse> {
    return ProcedurePageResponse.from(key, await this.procedureService.findByKey(key))
  }

  @ApiBearerAuth()
  @Put(':key')
  @RequirePermissions(ASSOCIATION_PERMISSIONS.Manage)
  async save(@Param('key') key: string, @Body() dto: SaveProcedurePageDto): Promise<ProcedurePageResponse> {
    return ProcedurePageResponse.from(key, await this.procedureService.save(key, dto))
  }
}

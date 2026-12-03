import { Body, Controller, Get, Put } from '@nestjs/common'
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger'
import { Public } from '@app/common/decorators/public.decorator'
import { RequirePermissions } from '@app/common/decorators/require-permissions.decorator'
import { ASSOCIATION_PERMISSIONS } from '../association.permissions'
import { SaveCouncilPageDto } from '../dto/council-page.dto'
import { CouncilPageResponse } from '../dto/council-page.response'
import { CouncilPageService } from '../services/council-page.service'

@ApiTags('association')
@Controller('association/council')
export class CouncilPageController {
  constructor(private readonly councilService: CouncilPageService) {}

  @Public()
  @Get()
  async get(): Promise<CouncilPageResponse> {
    return CouncilPageResponse.from(await this.councilService.find())
  }

  @ApiBearerAuth()
  @Put()
  @RequirePermissions(ASSOCIATION_PERMISSIONS.Manage)
  async save(@Body() dto: SaveCouncilPageDto): Promise<CouncilPageResponse> {
    return CouncilPageResponse.from(await this.councilService.save(dto))
  }
}

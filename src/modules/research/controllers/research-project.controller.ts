import { Controller, Get, Param, Query } from '@nestjs/common'
import { ApiTags } from '@nestjs/swagger'
import { Public } from '@app/common/decorators/public.decorator'
import { ListQueryDto, Paginated } from '@app/common/pagination/pagination'
import { ResearchProjectResponse } from '../dto/research-project.response'
import { ResearchProjectService } from '../services/research-project.service'

/** Visitors only see projects an admin approved and the editor published. */
@ApiTags('research')
@Controller('research/projects')
export class ResearchProjectController {
  constructor(private readonly researchService: ResearchProjectService) {}

  @Public()
  @Get()
  async list(): Promise<ResearchProjectResponse[]> {
    return (await this.researchService.findVisible()).map(ResearchProjectResponse.toPublic)
  }

  @Public()
  @Get('search')
  async search(@Query() query: ListQueryDto): Promise<Paginated<ResearchProjectResponse>> {
    return (await this.researchService.searchVisible(query)).map(ResearchProjectResponse.toPublic)
  }

  @Public()
  @Get('slug/:slug')
  async getBySlug(@Param('slug') slug: string): Promise<ResearchProjectResponse> {
    return ResearchProjectResponse.toPublic(await this.researchService.findVisibleBySlug(slug))
  }
}

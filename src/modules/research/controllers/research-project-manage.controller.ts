import { Body, Controller, Delete, Get, Param, Patch, Post, Query } from '@nestjs/common'
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger'
import { hasPermissions } from '@app/common/auth/access-policy'
import { CurrentUser } from '@app/common/decorators/current-user.decorator'
import { RequirePermissions } from '@app/common/decorators/require-permissions.decorator'
import { ListQueryDto, Paginated } from '@app/common/pagination/pagination'
import { ParseObjectIdPipe } from '@app/common/validation/parse-object-id.pipe'
import type { AuthUser } from '@app/common/auth/auth-user'
import {
  CreateResearchProjectDto,
  ReviewResearchProjectDto,
  UpdateResearchProjectDto
} from '../dto/research-project.dto'
import { ResearchProjectResponse } from '../dto/research-project.response'
import { RESEARCH_PERMISSIONS } from '../research.permissions'
import { ResearchProjectService } from '../services/research-project.service'

/** The id of a user who may approve, so that what they write needs no review. */
const approverId = (user: AuthUser) =>
  hasPermissions(user, [RESEARCH_PERMISSIONS.Approve]) ? user.id : undefined

/** The dashboard sees every project, whatever its review state. */
@ApiTags('research')
@ApiBearerAuth()
@Controller('research/projects/manage')
export class ResearchProjectManageController {
  constructor(private readonly researchService: ResearchProjectService) {}

  @Get()
  @RequirePermissions(RESEARCH_PERMISSIONS.Manage)
  async list(@Query() query: ListQueryDto): Promise<Paginated<ResearchProjectResponse>> {
    const page = await this.researchService.findPage(query)
    return page.map((project) => ResearchProjectResponse.from(project))
  }

  @Get(':id')
  @RequirePermissions(RESEARCH_PERMISSIONS.Manage)
  async get(@Param('id', ParseObjectIdPipe) id: string): Promise<ResearchProjectResponse> {
    return ResearchProjectResponse.from(await this.researchService.findById(id))
  }

  @Post()
  @RequirePermissions(RESEARCH_PERMISSIONS.Manage)
  async create(
    @Body() dto: CreateResearchProjectDto,
    @CurrentUser() user: AuthUser
  ): Promise<ResearchProjectResponse> {
    const project = await this.researchService.create(dto, { approverId: approverId(user) })
    return ResearchProjectResponse.from(project)
  }

  @Patch(':id')
  @RequirePermissions(RESEARCH_PERMISSIONS.Manage)
  async update(
    @Param('id', ParseObjectIdPipe) id: string,
    @Body() dto: UpdateResearchProjectDto,
    @CurrentUser() user: AuthUser
  ): Promise<ResearchProjectResponse> {
    return ResearchProjectResponse.from(await this.researchService.update(id, dto, approverId(user)))
  }

  /** Approve or reject. Needs its own permission, not `research:manage`. */
  @Patch(':id/review')
  @RequirePermissions(RESEARCH_PERMISSIONS.Approve)
  async review(
    @Param('id', ParseObjectIdPipe) id: string,
    @Body() dto: ReviewResearchProjectDto,
    @CurrentUser() user: AuthUser
  ): Promise<ResearchProjectResponse> {
    return ResearchProjectResponse.from(await this.researchService.review(id, dto, user.id))
  }

  @Delete(':id')
  @RequirePermissions(RESEARCH_PERMISSIONS.Manage)
  delete(@Param('id', ParseObjectIdPipe) id: string): Promise<void> {
    return this.researchService.delete(id)
  }
}

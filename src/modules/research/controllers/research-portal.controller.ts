import { Body, Controller, Delete, Get, Param, Patch, Post, Query } from '@nestjs/common'
import { ListQueryDto, Paginated } from '@app/common/pagination/pagination'
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger'
import type { AuthUser } from '@app/common/auth/auth-user'
import { CurrentUser } from '@app/common/decorators/current-user.decorator'
import { RequirePermissions } from '@app/common/decorators/require-permissions.decorator'
import { ParseObjectIdPipe } from '@app/common/validation/parse-object-id.pipe'
import { VisibilityDto } from '../../approval/dto/visibility.dto'
import { MEMBER_PERMISSIONS } from '../../member/member.permissions'
import { CreateOwnResearchDto, UpdateOwnResearchDto } from '../dto/research-portal.dto'
import { ResearchProjectResponse } from '../dto/research-project.response'
import { ResearchProjectHydrated } from '../schemas/research-project.schema'
import { ResearchPortalService } from '../services/research-portal.service'

/** Of the signed-in member. Sent for approval at `member-portal/approvals`. */
@ApiTags('member-portal')
@ApiBearerAuth()
@Controller('member-portal/research-projects')
@RequirePermissions(MEMBER_PERMISSIONS.Portal)
export class ResearchPortalController {
  constructor(private readonly portal: ResearchPortalService) {}

  @Get()
  async list(
    @CurrentUser() user: AuthUser,
    @Query() query: ListQueryDto
  ): Promise<Paginated<ResearchProjectResponse>> {
    return (await this.portal.findPage(user.id, query)).map((project) =>
      ResearchProjectResponse.from(project)
    )
  }

  @Get(':id')
  async get(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseObjectIdPipe) id: string
  ): Promise<ResearchProjectResponse> {
    return this.respond(await this.portal.findOne(user.id, id))
  }

  @Post()
  async create(
    @CurrentUser() user: AuthUser,
    @Body() dto: CreateOwnResearchDto
  ): Promise<ResearchProjectResponse> {
    return this.respond(await this.portal.create(user.id, dto))
  }

  @Patch(':id')
  async update(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseObjectIdPipe) id: string,
    @Body() dto: UpdateOwnResearchDto
  ): Promise<ResearchProjectResponse> {
    return this.respond(await this.portal.update(user.id, id, dto))
  }

  @Patch(':id/visibility')
  async setVisibility(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseObjectIdPipe) id: string,
    @Body() dto: VisibilityDto
  ): Promise<ResearchProjectResponse> {
    return this.respond(await this.portal.setVisibility(user.id, id, dto.isPublished))
  }

  @Delete(':id')
  delete(@CurrentUser() user: AuthUser, @Param('id', ParseObjectIdPipe) id: string): Promise<void> {
    return this.portal.delete(user.id, id)
  }

  private async respond(project: ResearchProjectHydrated): Promise<ResearchProjectResponse> {
    return ResearchProjectResponse.from(project)
  }
}

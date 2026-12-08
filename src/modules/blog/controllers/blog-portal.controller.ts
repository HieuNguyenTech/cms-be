import { Body, Controller, Delete, Get, Param, Patch, Post, Query } from '@nestjs/common'
import { ListQueryDto, Paginated } from '@app/common/pagination/pagination'
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger'
import type { AuthUser } from '@app/common/auth/auth-user'
import { CurrentUser } from '@app/common/decorators/current-user.decorator'
import { RequirePermissions } from '@app/common/decorators/require-permissions.decorator'
import { ParseObjectIdPipe } from '@app/common/validation/parse-object-id.pipe'
import { VisibilityDto } from '../../approval/dto/visibility.dto'
import { MEMBER_PERMISSIONS } from '../../member/member.permissions'
import { PublishingType, type RecordSchedule } from '../../publishing/publishing.types'
import { PublishingService } from '../../publishing/services/publishing.service'
import { CreateOwnBlogPostDto, UpdateOwnBlogPostDto } from '../dto/blog-portal.dto'
import { BlogPostResponse, BlogPostSummaryResponse } from '../dto/blog-post.response'
import { BlogPostDocument } from '../schemas/blog-post.schema'
import { BlogPortalService } from '../services/blog-portal.service'
import { BlogPostService } from '../services/blog-post.service'

/** Of the signed-in member. Sent for approval at `member-portal/approvals`. */
@ApiTags('member-portal')
@ApiBearerAuth()
@Controller('member-portal/blog-posts')
@RequirePermissions(MEMBER_PERMISSIONS.Portal)
export class BlogPortalController {
  constructor(
    private readonly portal: BlogPortalService,
    private readonly posts: BlogPostService,
    private readonly publishing: PublishingService
  ) {}

  @Get()
  async list(
    @CurrentUser() user: AuthUser,
    @Query() query: ListQueryDto
  ): Promise<Paginated<BlogPostSummaryResponse & { schedule: RecordSchedule | null }>> {
    const page = await this.portal.findPage(user.id, query)
    const ids = page.items.map((post) => post.id as string)
    const schedules = await this.publishing.readSchedules(PublishingType.Blog, ids)
    return page.map((post) => ({
      ...BlogPostSummaryResponse.from(post),
      schedule: schedules(post.id as string)
    }))
  }

  @Get(':id')
  async get(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseObjectIdPipe) id: string
  ): Promise<BlogPostResponse> {
    return this.respond(await this.portal.findOne(user.id, id))
  }

  @Post()
  async create(@CurrentUser() user: AuthUser, @Body() dto: CreateOwnBlogPostDto): Promise<BlogPostResponse> {
    return this.respond(await this.portal.create(user.id, dto))
  }

  @Patch(':id')
  async update(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseObjectIdPipe) id: string,
    @Body() dto: UpdateOwnBlogPostDto
  ): Promise<BlogPostResponse> {
    return this.respond(await this.portal.update(user.id, id, dto))
  }

  @Patch(':id/visibility')
  async setVisibility(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseObjectIdPipe) id: string,
    @Body() dto: VisibilityDto
  ): Promise<BlogPostResponse> {
    return this.respond(await this.portal.setVisibility(user.id, id, dto.isPublished))
  }

  @Delete(':id')
  delete(@CurrentUser() user: AuthUser, @Param('id', ParseObjectIdPipe) id: string): Promise<void> {
    return this.portal.delete(user.id, id)
  }

  private async respond(post: BlogPostDocument): Promise<BlogPostResponse> {
    return BlogPostResponse.fromDetail(await this.posts.detail(post))
  }
}

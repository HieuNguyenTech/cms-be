import { Body, Controller, Get, HttpCode, HttpStatus, Param, Post, Query } from '@nestjs/common'
import { minutes, Throttle } from '@nestjs/throttler'
import { ApprovalType } from '../../approval/approval.types'
import { readApprovals, type RecordApproval } from '../../approval/record-approval'
import { ApprovalService } from '../../approval/services/approval.service'
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger'
import { RequirePermissions } from '@app/common/decorators/require-permissions.decorator'
import { Paginated } from '@app/common/pagination/pagination'
import { ParseObjectIdPipe } from '@app/common/validation/parse-object-id.pipe'
import { BLOG_PERMISSIONS } from '../blog.permissions'
import { BlogPostExportQueryDto, ImportBlogPostsDto, ManageBlogPostQueryDto } from '../dto/blog-post.dto'
import { BlogPostImportResponse, BlogPostResponse, BlogPostSummaryResponse } from '../dto/blog-post.response'
import { BlogPostService } from '../services/blog-post.service'

/** Reads posts in every status, for the CMS. */
@ApiTags('blog')
@ApiBearerAuth()
@Controller('blog/manage/posts')
@RequirePermissions(BLOG_PERMISSIONS.Manage)
export class BlogPostManageController {
  constructor(
    private readonly postService: BlogPostService,
    private readonly approvals: ApprovalService
  ) {}

  @Get()
  async list(
    @Query() query: ManageBlogPostQueryDto
  ): Promise<Paginated<BlogPostSummaryResponse & RecordApproval>> {
    const page = await this.postService.findPage(query)
    const approval = await readApprovals(this.approvals, ApprovalType.Blog, page.items)
    return page.map((post) => ({ ...BlogPostSummaryResponse.from(post), ...approval(post) }))
  }

  /** Every matching post with its content, unpaged, for a spreadsheet. */
  @Get('export')
  async export(@Query() query: BlogPostExportQueryDto): Promise<BlogPostResponse[]> {
    const posts = await this.postService.findForExport(query)
    return posts.map((post) =>
      BlogPostResponse.fromDetail({ post, category: null, relatedPostIds: [], relatedPosts: [] })
    )
  }

  /** Adds posts from a spreadsheet, like creating each of them. */
  @Post('import')
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { ttl: minutes(1), limit: 5 } })
  importPosts(@Body() dto: ImportBlogPostsDto): Promise<BlogPostImportResponse> {
    return this.postService.importMany(dto.posts)
  }

  @Get(':id')
  async get(@Param('id', ParseObjectIdPipe) id: string): Promise<BlogPostResponse> {
    const post = await this.postService.findById(id)
    return BlogPostResponse.fromDetail(await this.postService.detail(post))
  }
}

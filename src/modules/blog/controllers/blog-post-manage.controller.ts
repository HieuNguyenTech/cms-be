import { Controller, Get, Param, Query } from '@nestjs/common'
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger'
import { RequirePermissions } from '@app/common/decorators/require-permissions.decorator'
import { Paginated } from '@app/common/pagination/pagination'
import { ParseObjectIdPipe } from '@app/common/validation/parse-object-id.pipe'
import { BLOG_PERMISSIONS } from '../blog.permissions'
import { ManageBlogPostQueryDto } from '../dto/blog-post.dto'
import { BlogPostResponse, BlogPostSummaryResponse } from '../dto/blog-post.response'
import { BlogPostService } from '../services/blog-post.service'

/** Reads posts in every status, for the CMS. */
@ApiTags('blog')
@ApiBearerAuth()
@Controller('blog/manage/posts')
@RequirePermissions(BLOG_PERMISSIONS.Manage)
export class BlogPostManageController {
  constructor(private readonly postService: BlogPostService) {}

  @Get()
  async list(@Query() query: ManageBlogPostQueryDto): Promise<Paginated<BlogPostSummaryResponse>> {
    const page = await this.postService.findPage(query)
    return page.map((post) => BlogPostSummaryResponse.from(post))
  }

  @Get(':id')
  async get(@Param('id', ParseObjectIdPipe) id: string): Promise<BlogPostResponse> {
    const post = await this.postService.findById(id)
    return BlogPostResponse.fromDetail(await this.postService.detail(post))
  }
}

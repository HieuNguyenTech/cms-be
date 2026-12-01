import { Body, Controller, Delete, Get, Param, ParseEnumPipe, Patch, Post, Query } from '@nestjs/common'
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger'
import { Public } from '@app/common/decorators/public.decorator'
import { RequirePermissions } from '@app/common/decorators/require-permissions.decorator'
import { Paginated } from '@app/common/pagination/pagination'
import { ParseObjectIdPipe } from '@app/common/validation/parse-object-id.pipe'
import { BLOG_PERMISSIONS } from '../blog.permissions'
import { BlogPostQueryDto, CreateBlogPostDto, UpdateBlogPostDto } from '../dto/blog-post.dto'
import { BlogPostResponse, BlogPostSummaryResponse } from '../dto/blog-post.response'
import { BlogPostDocument, BlogPostStatus } from '../schemas/blog-post.schema'
import { BlogPostService } from '../services/blog-post.service'

const LANGUAGES = { vi: 'vi', en: 'en' } as const

/** Reading here shows published posts only. Drafts are read through `blog/manage/posts`. */
@ApiTags('blog')
@Controller('blog/posts')
export class BlogPostController {
  constructor(private readonly postService: BlogPostService) {}

  @Public()
  @Get()
  async list(@Query() query: BlogPostQueryDto): Promise<Paginated<BlogPostSummaryResponse>> {
    const page = await this.postService.findPage({ ...query, status: BlogPostStatus.Published })
    return page.map((post) => BlogPostSummaryResponse.from(post))
  }

  @Public()
  @Get('by-slug/:lang/:slug')
  async getBySlug(
    @Param('lang', new ParseEnumPipe(LANGUAGES)) lang: 'vi' | 'en',
    @Param('slug') slug: string
  ): Promise<BlogPostResponse> {
    const post = await this.postService.findPublishedBySlug(lang, slug)
    return this.respond(post, BlogPostStatus.Published)
  }

  @Public()
  @Get(':id')
  async get(@Param('id', ParseObjectIdPipe) id: string): Promise<BlogPostResponse> {
    const post = await this.postService.findPublishedById(id)
    return this.respond(post, BlogPostStatus.Published)
  }

  @ApiBearerAuth()
  @Post()
  @RequirePermissions(BLOG_PERMISSIONS.Manage)
  async create(@Body() dto: CreateBlogPostDto): Promise<BlogPostResponse> {
    return this.respond(await this.postService.create(dto))
  }

  @ApiBearerAuth()
  @Patch(':id')
  @RequirePermissions(BLOG_PERMISSIONS.Manage)
  async update(
    @Param('id', ParseObjectIdPipe) id: string,
    @Body() dto: UpdateBlogPostDto
  ): Promise<BlogPostResponse> {
    return this.respond(await this.postService.update(id, dto))
  }

  @ApiBearerAuth()
  @Delete(':id')
  @RequirePermissions(BLOG_PERMISSIONS.Manage)
  delete(@Param('id', ParseObjectIdPipe) id: string): Promise<void> {
    return this.postService.delete(id)
  }

  private async respond(post: BlogPostDocument, status?: BlogPostStatus): Promise<BlogPostResponse> {
    return BlogPostResponse.fromDetail(await this.postService.detail(post, status))
  }
}

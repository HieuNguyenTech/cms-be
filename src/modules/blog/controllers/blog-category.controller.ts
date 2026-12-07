import { Body, Controller, Delete, Get, Param, Patch, Post, Query } from '@nestjs/common'
import { ListQueryDto, Paginated } from '@app/common/pagination/pagination'
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger'
import { Public } from '@app/common/decorators/public.decorator'
import { RequirePermissions } from '@app/common/decorators/require-permissions.decorator'
import { ParseObjectIdPipe } from '@app/common/validation/parse-object-id.pipe'
import { BLOG_PERMISSIONS } from '../blog.permissions'
import { CreateBlogCategoryDto, UpdateBlogCategoryDto } from '../dto/blog-category.dto'
import { BlogCategoryResponse } from '../dto/blog-category.response'
import { BlogCategoryService } from '../services/blog-category.service'

@ApiTags('blog')
@Controller('blog/categories')
export class BlogCategoryController {
  constructor(private readonly categoryService: BlogCategoryService) {}

  @Public()
  @Get()
  async list(): Promise<BlogCategoryResponse[]> {
    return (await this.categoryService.findAll()).map(BlogCategoryResponse.from)
  }

  /** One page of the dashboard table. */
  @Public()
  @Get('search')
  async search(@Query() query: ListQueryDto): Promise<Paginated<BlogCategoryResponse>> {
    return (await this.categoryService.search(query)).map(BlogCategoryResponse.from)
  }

  @Public()
  @Get(':id')
  async get(@Param('id', ParseObjectIdPipe) id: string): Promise<BlogCategoryResponse> {
    return BlogCategoryResponse.from(await this.categoryService.findById(id))
  }

  @ApiBearerAuth()
  @Post()
  @RequirePermissions(BLOG_PERMISSIONS.Manage)
  async create(@Body() dto: CreateBlogCategoryDto): Promise<BlogCategoryResponse> {
    return BlogCategoryResponse.from(await this.categoryService.create(dto))
  }

  @ApiBearerAuth()
  @Patch(':id')
  @RequirePermissions(BLOG_PERMISSIONS.Manage)
  async update(
    @Param('id', ParseObjectIdPipe) id: string,
    @Body() dto: UpdateBlogCategoryDto
  ): Promise<BlogCategoryResponse> {
    return BlogCategoryResponse.from(await this.categoryService.update(id, dto))
  }

  @ApiBearerAuth()
  @Delete(':id')
  @RequirePermissions(BLOG_PERMISSIONS.Manage)
  delete(@Param('id', ParseObjectIdPipe) id: string): Promise<void> {
    return this.categoryService.delete(id)
  }
}

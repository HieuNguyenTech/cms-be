import { Body, Controller, Delete, Get, Param, Patch, Post, Query } from '@nestjs/common'
import { ListQueryDto, Paginated } from '@app/common/pagination/pagination'
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger'
import { Public } from '@app/common/decorators/public.decorator'
import { RequirePermissions } from '@app/common/decorators/require-permissions.decorator'
import { ParseObjectIdPipe } from '@app/common/validation/parse-object-id.pipe'
import { CreateProductCategoryDto, UpdateProductCategoryDto } from '../dto/product.dto'
import { ProductCategoryResponse } from '../dto/product.response'
import { PRODUCT_PERMISSIONS } from '../product.permissions'
import { ProductCategoryService } from '../services/product-category.service'

/** Shared by all members. Members add in the portal; the office edits and deletes. */
@ApiTags('product-categories')
@Controller('product-categories')
export class ProductCategoryController {
  constructor(private readonly categoryService: ProductCategoryService) {}

  @Public()
  @Get()
  async list(): Promise<ProductCategoryResponse[]> {
    return (await this.categoryService.findAll()).map((category) => ProductCategoryResponse.from(category))
  }

  @ApiBearerAuth()
  @Get('manage')
  @RequirePermissions(PRODUCT_PERMISSIONS.Read)
  async manageList(): Promise<ProductCategoryResponse[]> {
    const [categories, counts] = await Promise.all([
      this.categoryService.findAll(),
      this.categoryService.countProducts()
    ])
    return categories.map((category) => ProductCategoryResponse.from(category, counts.get(category.id) ?? 0))
  }

  /** One page of the dashboard table, with the number of products in each category. */
  @ApiBearerAuth()
  @Get('manage/search')
  @RequirePermissions(PRODUCT_PERMISSIONS.Read)
  async manageSearch(@Query() query: ListQueryDto): Promise<Paginated<ProductCategoryResponse>> {
    const [page, counts] = await Promise.all([
      this.categoryService.search(query),
      this.categoryService.countProducts()
    ])
    return page.map((category) => ProductCategoryResponse.from(category, counts.get(category.id) ?? 0))
  }

  @ApiBearerAuth()
  @Post('manage')
  @RequirePermissions(PRODUCT_PERMISSIONS.Manage)
  async create(@Body() dto: CreateProductCategoryDto): Promise<ProductCategoryResponse> {
    return ProductCategoryResponse.from(await this.categoryService.create(dto))
  }

  @ApiBearerAuth()
  @Patch('manage/:id')
  @RequirePermissions(PRODUCT_PERMISSIONS.Manage)
  async update(
    @Param('id', ParseObjectIdPipe) id: string,
    @Body() dto: UpdateProductCategoryDto
  ): Promise<ProductCategoryResponse> {
    return ProductCategoryResponse.from(await this.categoryService.update(id, dto))
  }

  @ApiBearerAuth()
  @Delete('manage/:id')
  @RequirePermissions(PRODUCT_PERMISSIONS.Manage)
  delete(@Param('id', ParseObjectIdPipe) id: string): Promise<void> {
    return this.categoryService.delete(id)
  }
}

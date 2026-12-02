import { Body, Controller, Get, Post } from '@nestjs/common'
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger'
import { RequirePermissions } from '@app/common/decorators/require-permissions.decorator'
import { MEMBER_PERMISSIONS } from '../../member/member.permissions'
import { CreateProductCategoryDto } from '../dto/product.dto'
import { ProductCategoryResponse } from '../dto/product.response'
import { ProductCategoryService } from '../services/product-category.service'

/** A member adds a category that is missing. It is shared by all members. */
@ApiTags('member-portal')
@ApiBearerAuth()
@Controller('member-portal/product-categories')
@RequirePermissions(MEMBER_PERMISSIONS.Portal)
export class ProductCategoryPortalController {
  constructor(private readonly categoryService: ProductCategoryService) {}

  @Get()
  async list(): Promise<ProductCategoryResponse[]> {
    return (await this.categoryService.findAll()).map((category) => ProductCategoryResponse.from(category))
  }

  @Post()
  async create(@Body() dto: CreateProductCategoryDto): Promise<ProductCategoryResponse> {
    return ProductCategoryResponse.from(await this.categoryService.create(dto))
  }
}

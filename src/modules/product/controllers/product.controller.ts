import { Body, Controller, Delete, Get, Param, Patch, Put, Query, Res } from '@nestjs/common'
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger'
import { FastifyReply } from 'fastify'
import type { AuthUser } from '@app/common/auth/auth-user'
import { CurrentUser } from '@app/common/decorators/current-user.decorator'
import { Public } from '@app/common/decorators/public.decorator'
import { RequirePermissions } from '@app/common/decorators/require-permissions.decorator'
import { sendPdf } from '@app/common/http/send-pdf'
import { Paginated } from '@app/common/pagination/pagination'
import { ParseObjectIdPipe } from '@app/common/validation/parse-object-id.pipe'
import { VisibilityDto } from '../../approval/dto/visibility.dto'
import { ProductQueryDto, PublicProductQueryDto, ReviewProductDto, SaveProductDto } from '../dto/product.dto'
import { ProductResponse, PublicProductResponse } from '../dto/product.response'
import { PRODUCT_PERMISSIONS } from '../product.permissions'
import { ProductService } from '../services/product.service'

@ApiTags('products')
@Controller('products')
export class ProductController {
  constructor(private readonly productService: ProductService) {}

  @Public()
  @Get()
  async list(@Query() query: PublicProductQueryDto): Promise<Paginated<PublicProductResponse>> {
    const { page, owners, categories } = await this.productService.findPublicPage(query)
    return page.map((product) =>
      PublicProductResponse.from(
        product,
        owners.get(product.memberId.toString()),
        categories.get(product.categoryId.toString())
      )
    )
  }

  @ApiBearerAuth()
  @Get('manage')
  @RequirePermissions(PRODUCT_PERMISSIONS.Read)
  async manageList(@Query() query: ProductQueryDto): Promise<Paginated<ProductResponse>> {
    const { page, owners, categories } = await this.productService.findPage(query)
    return page.map((product) =>
      ProductResponse.fromReview(
        product,
        owners.get(product.memberId.toString()),
        categories.get(product.categoryId.toString())
      )
    )
  }

  @ApiBearerAuth()
  @Get('manage/:id/document')
  @RequirePermissions(PRODUCT_PERMISSIONS.Read)
  async manageDocument(@Param('id', ParseObjectIdPipe) id: string, @Res() reply: FastifyReply) {
    const { name, stream } = await this.productService.openDocument(await this.productService.findById(id))
    return sendPdf(reply, name, stream)
  }

  /** The office corrects the content, whatever the state of the product. */
  @ApiBearerAuth()
  @Put('manage/:id')
  @RequirePermissions(PRODUCT_PERMISSIONS.Manage)
  async manageUpdate(
    @Param('id', ParseObjectIdPipe) id: string,
    @Body() dto: SaveProductDto
  ): Promise<ProductResponse> {
    return ProductResponse.fromReview(await this.productService.manageUpdate(id, dto))
  }

  @ApiBearerAuth()
  @Patch('manage/:id')
  @RequirePermissions(PRODUCT_PERMISSIONS.Manage)
  async review(
    @Param('id', ParseObjectIdPipe) id: string,
    @Body() dto: ReviewProductDto,
    @CurrentUser() user: AuthUser
  ): Promise<ProductResponse> {
    return ProductResponse.fromReview(await this.productService.review(id, dto, user.id))
  }

  @ApiBearerAuth()
  @Patch('manage/:id/visibility')
  @RequirePermissions(PRODUCT_PERMISSIONS.Manage)
  async visibility(
    @Param('id', ParseObjectIdPipe) id: string,
    @Body() dto: VisibilityDto
  ): Promise<ProductResponse> {
    return ProductResponse.fromReview(await this.productService.setVisibility(id, dto.isPublished))
  }

  @ApiBearerAuth()
  @Delete('manage/:id')
  @RequirePermissions(PRODUCT_PERMISSIONS.Manage)
  delete(@Param('id', ParseObjectIdPipe) id: string): Promise<void> {
    return this.productService.delete(id)
  }

  // Declared after `manage`, which must not be read as an id.

  @Public()
  @Get(':id')
  async get(@Param('id', ParseObjectIdPipe) id: string): Promise<PublicProductResponse> {
    const { product, ownerName, categoryName } = await this.productService.findPublicById(id)
    return PublicProductResponse.from(product, ownerName, categoryName)
  }

  @Public()
  @Get(':id/document')
  async document(@Param('id', ParseObjectIdPipe) id: string, @Res() reply: FastifyReply) {
    const product = await this.productService.findPublicProduct(id)
    const { name, stream } = await this.productService.openDocument(product)
    return sendPdf(reply, name, stream)
  }
}

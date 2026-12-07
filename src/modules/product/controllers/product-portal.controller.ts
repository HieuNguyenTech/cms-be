import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Put,
  Query,
  Res
} from '@nestjs/common'
import { Paginated } from '@app/common/pagination/pagination'
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger'
import { FastifyReply } from 'fastify'
import type { AuthUser } from '@app/common/auth/auth-user'
import { CurrentUser } from '@app/common/decorators/current-user.decorator'
import { RequirePermissions } from '@app/common/decorators/require-permissions.decorator'
import { sendPdf } from '@app/common/http/send-pdf'
import { ParseObjectIdPipe } from '@app/common/validation/parse-object-id.pipe'
import { VisibilityDto } from '../../approval/dto/visibility.dto'
import { MEMBER_PERMISSIONS } from '../../member/member.permissions'
import { ProductQueryDto, SaveProductDto } from '../dto/product.dto'
import { ProductResponse } from '../dto/product.response'
import { ProductService } from '../services/product.service'

/** The products of the signed-in member. */
@ApiTags('member-portal')
@ApiBearerAuth()
@Controller('member-portal/products')
@RequirePermissions(MEMBER_PERMISSIONS.Portal)
export class ProductPortalController {
  constructor(private readonly productService: ProductService) {}

  @Get()
  async list(
    @CurrentUser() user: AuthUser,
    @Query() query: ProductQueryDto
  ): Promise<Paginated<ProductResponse>> {
    const { page, categories } = await this.productService.findOwnPage(user.id, query)
    return page.map((product) =>
      ProductResponse.fromReview(product, undefined, categories.get(product.categoryId.toString()))
    )
  }

  @Post()
  async create(@CurrentUser() user: AuthUser, @Body() dto: SaveProductDto): Promise<ProductResponse> {
    return ProductResponse.fromReview(await this.productService.create(user.id, dto))
  }

  @Put(':id')
  async update(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseObjectIdPipe) id: string,
    @Body() dto: SaveProductDto
  ): Promise<ProductResponse> {
    return ProductResponse.fromReview(await this.productService.update(user.id, id, dto))
  }

  /** Sends a draft for review. */
  @Post(':id/submit')
  @HttpCode(HttpStatus.OK)
  async submit(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseObjectIdPipe) id: string
  ): Promise<ProductResponse> {
    return ProductResponse.fromReview(await this.productService.submit(user.id, id))
  }

  /** The owner decides whether an approved product is on the website. */
  @Patch(':id/visibility')
  async visibility(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseObjectIdPipe) id: string,
    @Body() dto: VisibilityDto
  ): Promise<ProductResponse> {
    return ProductResponse.fromReview(
      await this.productService.setOwnVisibility(user.id, id, dto.isPublished)
    )
  }

  @Delete(':id')
  delete(@CurrentUser() user: AuthUser, @Param('id', ParseObjectIdPipe) id: string): Promise<void> {
    return this.productService.deleteOwn(user.id, id)
  }

  @Get(':id/document')
  async document(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseObjectIdPipe) id: string,
    @Res() reply: FastifyReply
  ) {
    const product = await this.productService.findOwn(user.id, id)
    const { name, stream } = await this.productService.openDocument(product)
    return sendPdf(reply, name, stream)
  }
}

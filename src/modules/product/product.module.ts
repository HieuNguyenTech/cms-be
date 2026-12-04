import { Module } from '@nestjs/common'
import { MongooseModule } from '@nestjs/mongoose'
import { MemberModule } from '../member/member.module'
import { ProductCategoryController } from './controllers/product-category.controller'
import { ProductCategoryPortalController } from './controllers/product-category-portal.controller'
import { ProductPortalController } from './controllers/product-portal.controller'
import { ProductController } from './controllers/product.controller'
import { ProductCategory, ProductCategorySchema } from './schemas/product-category.schema'
import { Product, ProductSchema } from './schemas/product.schema'
import { ProductCategoryService } from './services/product-category.service'
import { ProductDocumentStorage } from './services/product-document.storage'
import { ProductService } from './services/product.service'

import { ApprovalModule } from '../approval/approval.module'

@Module({
  imports: [
    ApprovalModule,
    MongooseModule.forFeature([
      { name: Product.name, schema: ProductSchema },
      { name: ProductCategory.name, schema: ProductCategorySchema }
    ]),
    MemberModule
  ],
  controllers: [
    ProductCategoryController,
    ProductCategoryPortalController,
    ProductController,
    ProductPortalController
  ],
  providers: [ProductService, ProductCategoryService, ProductDocumentStorage]
})
export class ProductModule {}

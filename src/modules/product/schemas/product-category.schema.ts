import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose'
import { HydratedDocument } from 'mongoose'

/** Names differ by more than their letter case: `Hạt giống` and `hạt giống` are one category. */
export const PRODUCT_CATEGORY_COLLATION = { locale: 'vi', strength: 2 } as const

@Schema({ timestamps: true, versionKey: false })
export class ProductCategory {
  createdAt: Date
  updatedAt: Date

  @Prop({ required: true, trim: true, maxlength: 150 }) name: string
  @Prop({ trim: true, maxlength: 2000 }) description?: string
}

export type ProductCategoryDocument = HydratedDocument<ProductCategory>
export const ProductCategorySchema = SchemaFactory.createForClass(ProductCategory)
// Shared by all members: a name is unique.
ProductCategorySchema.index({ name: 1 }, { unique: true, collation: PRODUCT_CATEGORY_COLLATION })

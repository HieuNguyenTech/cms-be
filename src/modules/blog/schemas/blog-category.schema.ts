import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose'
import { HydratedDocument } from 'mongoose'
import { LocalizedText, LocalizedTextSchema } from '../../association/schemas/localized-text.schema'

@Schema({ timestamps: true, versionKey: false })
export class BlogCategory {
  @Prop({ type: LocalizedTextSchema, required: true })
  name: LocalizedText

  /** Used in the page URL, unique in each language. */
  @Prop({ type: LocalizedTextSchema, required: true })
  slug: LocalizedText

  @Prop({ type: LocalizedTextSchema, default: () => ({}) })
  description: LocalizedText

  /** Lower numbers are shown first. */
  @Prop({ type: Number, default: 0 })
  order: number
}

export type BlogCategoryDocument = HydratedDocument<BlogCategory>
export const BlogCategorySchema = SchemaFactory.createForClass(BlogCategory)

BlogCategorySchema.index({ 'slug.vi': 1 }, { unique: true })
BlogCategorySchema.index({ 'slug.en': 1 }, { unique: true })

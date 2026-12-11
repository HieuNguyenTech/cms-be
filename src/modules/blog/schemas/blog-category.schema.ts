import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose'
import { HydratedDocument } from 'mongoose'
import { LocalizedText, LocalizedTextSchema } from '../../association/schemas/localized-text.schema'

/** The category of what members write. The id never changes; the name and the slug may. */
export const MEMBER_NEWS_CATEGORY_ID = '000000000000000000000001'

/** The category of the science and technology reports and articles, shown in that menu. Fixed like the one above. */
export const SCIENCE_ARTICLES_CATEGORY_ID = '000000000000000000000002'

/** The categories the system creates and needs: they cannot be deleted. */
export const SYSTEM_CATEGORIES = [
  {
    _id: MEMBER_NEWS_CATEGORY_ID,
    name: { vi: 'Tin hội viên', en: 'Member news' },
    slug: { vi: 'tin-hoi-vien', en: 'member-news' }
  },
  {
    _id: SCIENCE_ARTICLES_CATEGORY_ID,
    name: { vi: 'Báo cáo, bài viết KHCN', en: 'S&T reports and articles' },
    slug: { vi: 'bao-cao-bai-viet-khcn', en: 'st-reports-and-articles' }
  }
]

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

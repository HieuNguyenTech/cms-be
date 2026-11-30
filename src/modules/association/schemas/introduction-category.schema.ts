import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose'
import { HydratedDocument } from 'mongoose'
import { LocalizedText, LocalizedTextSchema } from './localized-text.schema'

/** The parent menu entry of every category. Fixed in code: the website builds its URLs on it. */
export const INTRODUCTION_SLUG: Readonly<LocalizedText> = { vi: 'gioi-thieu', en: 'about' }

/** One page under the introduction menu. Entries are created by users, not fixed in code. */
@Schema({ timestamps: true, versionKey: false })
export class IntroductionCategory {
  @Prop({ type: LocalizedTextSchema, required: true })
  name: LocalizedText

  /** The last part of the page URL, unique in each language. */
  @Prop({ type: LocalizedTextSchema, required: true })
  slug: LocalizedText

  /** A short summary shown above the content. */
  @Prop({ type: LocalizedTextSchema, default: () => ({}) })
  description: LocalizedText

  /** Empty when the page has no cover image. */
  @Prop({ type: String, default: '' })
  coverImageUrl: string

  @Prop({ type: LocalizedTextSchema, default: () => ({}) })
  coverCaption: LocalizedText

  @Prop({ type: LocalizedTextSchema, default: () => ({}) })
  content: LocalizedText

  /** Lower numbers are shown first. */
  @Prop({ type: Number, default: 0 })
  order: number

  /** Set by Mongoose. Moving a page in the menu does not change it. */
  updatedAt: Date
}

export type IntroductionCategoryDocument = HydratedDocument<IntroductionCategory>
export const IntroductionCategorySchema = SchemaFactory.createForClass(IntroductionCategory)

IntroductionCategorySchema.index({ 'slug.vi': 1 }, { unique: true })
IntroductionCategorySchema.index({ 'slug.en': 1 }, { unique: true })

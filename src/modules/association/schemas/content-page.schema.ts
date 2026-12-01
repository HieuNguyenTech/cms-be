import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose'
import { HydratedDocument } from 'mongoose'
import { LocalizedText, LocalizedTextSchema } from './localized-text.schema'

/**
 * Website pages with a fixed address whose content is written by users. The website declares
 * the same keys, as `<section>.<page>`.
 */
export const CONTENT_PAGE_KEYS: readonly string[] = ['members.benefits']

@Schema({ timestamps: true, versionKey: false })
export class ContentPage {
  @Prop({ type: String, required: true, unique: true })
  key: string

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

  /** Set by Mongoose. */
  updatedAt: Date
}

export type ContentPageDocument = HydratedDocument<ContentPage>
export const ContentPageSchema = SchemaFactory.createForClass(ContentPage)

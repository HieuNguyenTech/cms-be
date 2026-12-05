import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose'
import { HydratedDocument } from 'mongoose'
import { LocalizedText, LocalizedTextSchema } from './localized-text.schema'

/** A call to action on a banner; it is shown only where it has both a text and a link. */
@Schema({ _id: false })
export class BannerButton {
  @Prop({ type: LocalizedTextSchema, default: () => ({}) })
  text: LocalizedText

  /** A path of the website (`/...`) or a full http(s) link. */
  @Prop({ type: LocalizedTextSchema, default: () => ({}) })
  url: LocalizedText
}

export const BannerButtonSchema = SchemaFactory.createForClass(BannerButton)

@Schema({ timestamps: true, versionKey: false })
export class Banner {
  @Prop({ type: String, required: true, trim: true })
  imageUrl: string

  /** Small tag above the title. */
  @Prop({ type: LocalizedTextSchema, default: () => ({}) })
  label: LocalizedText

  @Prop({ type: LocalizedTextSchema, default: () => ({}) })
  title: LocalizedText

  @Prop({ type: LocalizedTextSchema, default: () => ({}) })
  description: LocalizedText

  @Prop({ type: BannerButtonSchema, default: () => ({}) })
  primaryButton: BannerButton

  @Prop({ type: BannerButtonSchema, default: () => ({}) })
  secondaryButton: BannerButton

  /** Lower numbers are shown first. */
  @Prop({ type: Number, default: 0 })
  order: number
}

export type BannerDocument = HydratedDocument<Banner>
export const BannerSchema = SchemaFactory.createForClass(Banner)

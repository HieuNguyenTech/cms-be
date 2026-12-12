import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose'
import { HydratedDocument } from 'mongoose'

export const LOGO_KINDS = ['carousel', 'link'] as const
export type LogoKind = (typeof LOGO_KINDS)[number]

@Schema({ timestamps: true, versionKey: false })
export class Logo {
  @Prop({ type: String, required: true, trim: true })
  name: string

  @Prop({ type: String, required: true, trim: true })
  imageUrl: string

  /** Where the logo links to; null when it is not clickable. */
  @Prop({ type: String, default: null, trim: true })
  linkUrl: string | null

  /** `carousel`: the home page strip. `link`: a titled card linking to another portal. */
  @Prop({ type: String, enum: LOGO_KINDS, default: 'carousel' })
  kind: LogoKind

  /** Lower numbers are shown first. */
  @Prop({ type: Number, default: 0 })
  order: number
}

export type LogoDocument = HydratedDocument<Logo>
export const LogoSchema = SchemaFactory.createForClass(Logo)

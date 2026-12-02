import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose'
import { HydratedDocument } from 'mongoose'

@Schema({ timestamps: true, versionKey: false })
export class Logo {
  @Prop({ type: String, required: true, trim: true })
  name: string

  @Prop({ type: String, required: true, trim: true })
  imageUrl: string

  /** Where the logo links to; null when it is not clickable. */
  @Prop({ type: String, default: null, trim: true })
  linkUrl: string | null

  /** Lower numbers are shown first. */
  @Prop({ type: Number, default: 0 })
  order: number
}

export type LogoDocument = HydratedDocument<Logo>
export const LogoSchema = SchemaFactory.createForClass(Logo)

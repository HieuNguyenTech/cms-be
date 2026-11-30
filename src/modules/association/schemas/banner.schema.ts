import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose'
import { HydratedDocument } from 'mongoose'

@Schema({ timestamps: true, versionKey: false })
export class Banner {
  @Prop({ type: String, required: true, trim: true })
  imageUrl: string

  /** Lower numbers are shown first. */
  @Prop({ type: Number, default: 0 })
  order: number
}

export type BannerDocument = HydratedDocument<Banner>
export const BannerSchema = SchemaFactory.createForClass(Banner)

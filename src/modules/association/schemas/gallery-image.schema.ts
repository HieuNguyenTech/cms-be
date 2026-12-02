import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose'
import { HydratedDocument } from 'mongoose'

@Schema({ timestamps: true, versionKey: false })
export class GalleryImage {
  /** Caption shown with the photo; may be empty. */
  @Prop({ type: String, default: '', trim: true })
  title: string

  /** Longer description shown with the photo; may be empty. */
  @Prop({ type: String, default: '', trim: true })
  description: string

  @Prop({ type: String, required: true, trim: true })
  imageUrl: string

  /** Lower numbers are shown first. */
  @Prop({ type: Number, default: 0 })
  order: number
}

export type GalleryImageDocument = HydratedDocument<GalleryImage>
export const GalleryImageSchema = SchemaFactory.createForClass(GalleryImage)

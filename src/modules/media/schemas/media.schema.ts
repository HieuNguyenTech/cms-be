import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose'
import { HydratedDocument } from 'mongoose'

@Schema({ timestamps: true, versionKey: false })
export class Media {
  createdAt: Date
  updatedAt: Date
  @Prop({ required: true, trim: true }) originalName: string
  @Prop({ required: true, trim: true }) storedName: string
  @Prop({ required: true, trim: true }) mimeType: string
  @Prop({ required: true, min: 1 }) size: number
  @Prop({ required: true, trim: true }) path: string
  /** Empty when the file sits directly in MEDIA_ROOT. */
  @Prop({ trim: true, default: '' }) folder: string
}

export type MediaDocument = HydratedDocument<Media>
export const MediaSchema = SchemaFactory.createForClass(Media)

// The library, newest first.
MediaSchema.index({ createdAt: -1, _id: -1 })

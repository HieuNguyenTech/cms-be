import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose'
import { HydratedDocument } from 'mongoose'
import { VIDEO_TYPES, VideoType } from '../video.types'

@Schema({ timestamps: true, versionKey: false })
export class Video {
  @Prop({ type: String, required: true, trim: true })
  title: string

  /** Longer description shown with the video; may be empty. */
  @Prop({ type: String, default: '', trim: true })
  description: string

  @Prop({ type: String, enum: VIDEO_TYPES, default: 'report' })
  type: VideoType

  /** Length shown on the cover, like 12:40; may be empty. */
  @Prop({ type: String, default: '', trim: true })
  duration: string

  /** Link of the video (YouTube, Vimeo or a video file); it is not stored here. */
  @Prop({ type: String, required: true, trim: true })
  videoUrl: string

  /** Lower numbers are shown first. */
  @Prop({ type: Number, default: 0 })
  order: number
}

export type VideoDocument = HydratedDocument<Video>
export const VideoSchema = SchemaFactory.createForClass(Video)

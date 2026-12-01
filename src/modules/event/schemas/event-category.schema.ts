import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose'
import { HydratedDocument } from 'mongoose'
import { LocalizedText, LocalizedTextSchema } from '../../association/schemas/localized-text.schema'

@Schema({ timestamps: true, versionKey: false })
export class EventCategory {
  @Prop({ type: LocalizedTextSchema, required: true })
  name: LocalizedText

  /** Used in the page URL, unique in each language. */
  @Prop({ type: LocalizedTextSchema, required: true })
  slug: LocalizedText

  /** Lower numbers are shown first. */
  @Prop({ type: Number, default: 0 })
  order: number
}

export type EventCategoryDocument = HydratedDocument<EventCategory>
export const EventCategorySchema = SchemaFactory.createForClass(EventCategory)

EventCategorySchema.index({ 'slug.vi': 1 }, { unique: true })
EventCategorySchema.index({ 'slug.en': 1 }, { unique: true })

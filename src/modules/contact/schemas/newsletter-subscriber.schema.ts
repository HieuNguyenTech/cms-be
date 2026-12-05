import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose'
import { HydratedDocument } from 'mongoose'

/** An address that asked for the newsletter. */
@Schema({ timestamps: true, versionKey: false })
export class NewsletterSubscriber {
  createdAt: Date

  @Prop({ required: true, unique: true, trim: true, lowercase: true, maxlength: 254 })
  email: string
}

export type NewsletterSubscriberDocument = HydratedDocument<NewsletterSubscriber>
export const NewsletterSubscriberSchema = SchemaFactory.createForClass(NewsletterSubscriber)

// The list, newest first.
NewsletterSubscriberSchema.index({ createdAt: -1, _id: -1 })

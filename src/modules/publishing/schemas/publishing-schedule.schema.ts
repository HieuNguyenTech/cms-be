import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose'
import { HydratedDocument } from 'mongoose'
import { PublishingStatus, PublishingType } from '../publishing.types'

/** The publishing of one record, run by the worker at `runAt`. */
@Schema({ timestamps: true, versionKey: false })
export class PublishingSchedule {
  createdAt: Date
  updatedAt: Date

  @Prop({ type: String, required: true, enum: PublishingType }) type: PublishingType
  @Prop({ required: true }) targetId: string
  /** Copied, so that the list still reads after the record is gone. */
  @Prop({ default: '' }) title: string
  @Prop({ required: true }) runAt: Date

  @Prop({ type: String, enum: PublishingStatus, default: PublishingStatus.Pending })
  status: PublishingStatus
  /** When the worker may next take it: `runAt` at first, later after each failure. */
  @Prop({ required: true }) nextAttemptAt: Date
  @Prop({ default: 0 }) attempts: number
  /** A worker that stops while it holds the job lets it go at this time. */
  @Prop() lockedUntil?: Date
  @Prop() lastError?: string
  @Prop() executedAt?: Date
  /** When it was done or cancelled; such jobs are deleted some time later. */
  @Prop() finishedAt?: Date
  @Prop() createdBy?: string
}

export type PublishingScheduleDocument = HydratedDocument<PublishingSchedule>
export const PublishingScheduleSchema = SchemaFactory.createForClass(PublishingSchedule)

// Only one waiting job per record.
PublishingScheduleSchema.index(
  { type: 1, targetId: 1 },
  { unique: true, partialFilterExpression: { status: PublishingStatus.Pending } }
)
PublishingScheduleSchema.index({ status: 1, nextAttemptAt: 1 })
PublishingScheduleSchema.index({ status: 1, lockedUntil: 1 })
PublishingScheduleSchema.index({ type: 1, runAt: -1, _id: -1 })
PublishingScheduleSchema.index({ type: 1, targetId: 1, status: 1 })
// Done and cancelled jobs go after 90 days; a failed one stays until it is retried or cancelled.
PublishingScheduleSchema.index({ finishedAt: 1 }, { expireAfterSeconds: 90 * 24 * 60 * 60 })

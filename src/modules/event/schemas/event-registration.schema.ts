import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose'
import { HydratedDocument, SchemaTypes, Types } from 'mongoose'
import { CalendarEvent } from './event.schema'

export enum RegistrationStatus {
  Registered = 'registered',
  Cancelled = 'cancelled'
}

@Schema({ timestamps: true, versionKey: false })
export class EventRegistration {
  createdAt: Date
  updatedAt: Date

  @Prop({ type: SchemaTypes.ObjectId, ref: CalendarEvent.name, required: true })
  eventId: Types.ObjectId

  @Prop({ required: true, trim: true, maxlength: 150 })
  name: string

  @Prop({ required: true, trim: true, maxlength: 200 })
  organization: string

  @Prop({ required: true, trim: true, lowercase: true, maxlength: 254 })
  email: string

  /** Seats taken, including the person who registered. */
  @Prop({ type: Number, required: true, min: 1 })
  attendees: number

  /** Only a `registered` one holds seats. */
  @Prop({ type: String, enum: RegistrationStatus, default: RegistrationStatus.Registered })
  status: RegistrationStatus
}

export type EventRegistrationDocument = HydratedDocument<EventRegistration>
export const EventRegistrationSchema = SchemaFactory.createForClass(EventRegistration)

// One active registration per email and event. A cancelled one does not block a new one.
EventRegistrationSchema.index(
  { eventId: 1, email: 1 },
  { unique: true, partialFilterExpression: { status: RegistrationStatus.Registered } }
)
EventRegistrationSchema.index({ eventId: 1, createdAt: -1, _id: -1 })

import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose'
import { HydratedDocument, SchemaTypes, Types } from 'mongoose'
import { LocalizedText, LocalizedTextSchema } from '../../association/schemas/localized-text.schema'
import { EventCategory } from './event-category.schema'

export enum EventStatus {
  Draft = 'draft',
  Published = 'published'
}

/** One line of the programme. */
@Schema({ _id: false })
export class AgendaItem {
  /** `HH:mm` */
  @Prop({ type: String, required: true })
  time: string

  @Prop({ type: LocalizedTextSchema, required: true })
  title: LocalizedText
}

export const AgendaItemSchema = SchemaFactory.createForClass(AgendaItem)

/**
 * A member who speaks. The name and organisation are copied when the event is saved, and may differ
 * from the member's: an academic title, or another person of the business.
 */
@Schema({ _id: false })
export class Speaker {
  @Prop({ type: SchemaTypes.ObjectId, required: true })
  memberId: Types.ObjectId

  /** Written the same in every language, with the academic title. */
  @Prop({ type: String, required: true, trim: true })
  name: string

  @Prop({ type: LocalizedTextSchema, default: () => ({}) })
  organization: LocalizedText
}

export const SpeakerSchema = SchemaFactory.createForClass(Speaker)

/** Named `CalendarEvent` because `Event` is already a global type. */
@Schema({ timestamps: true, versionKey: false })
export class CalendarEvent {
  @Prop({ type: SchemaTypes.ObjectId, ref: EventCategory.name, required: true, index: true })
  categoryId: Types.ObjectId

  /** Visitors only see published events. */
  @Prop({ type: String, enum: EventStatus, default: EventStatus.Draft })
  status: EventStatus

  @Prop({ type: LocalizedTextSchema, required: true })
  title: LocalizedText

  /** Used in the page URL, unique in each language. */
  @Prop({ type: LocalizedTextSchema, required: true })
  slug: LocalizedText

  /** A short summary, for lists. */
  @Prop({ type: LocalizedTextSchema, default: () => ({}) })
  description: LocalizedText

  /** Stored as sent. A client that renders it as HTML must sanitize it. */
  @Prop({ type: LocalizedTextSchema, default: () => ({}) })
  content: LocalizedText

  /** Empty when the event has no image. */
  @Prop({ type: String, default: '' })
  coverImageUrl: string

  @Prop({ type: Date, required: true })
  startAt: Date

  @Prop({ type: Date, required: true })
  endAt: Date

  /** The hall or building. */
  @Prop({ type: LocalizedTextSchema, default: () => ({}) })
  venue: LocalizedText

  @Prop({ type: LocalizedTextSchema, default: () => ({}) })
  city: LocalizedText

  @Prop({ type: LocalizedTextSchema, default: () => ({}) })
  organizer: LocalizedText

  /** Text, such as "Free". Nothing is charged here. */
  @Prop({ type: LocalizedTextSchema, default: () => ({}) })
  fee: LocalizedText

  /** Shown in this order. */
  @Prop({ type: [AgendaItemSchema], default: [] })
  agenda: AgendaItem[]

  /** Shown in this order. */
  @Prop({ type: [SpeakerSchema], default: [] })
  speakers: Speaker[]

  @Prop({ type: Boolean, default: false })
  registrationEnabled: boolean

  /** Shown above the form. */
  @Prop({ type: LocalizedTextSchema, default: () => ({}) })
  registrationNote: LocalizedText

  /** `YYYY-MM-DD`, the last day to register. Empty when there is none. */
  @Prop({ type: String, default: '' })
  registrationDeadline: string

  /** Seats in total. `null` means no limit. */
  @Prop({ type: Number, default: null })
  capacity: number | null

  /** Seats taken. Only changed by atomic updates, so that the capacity is never exceeded. */
  @Prop({ type: Number, default: 0 })
  registeredCount: number

  /** Set by Mongoose. */
  createdAt: Date
  updatedAt: Date
}

export type CalendarEventDocument = HydratedDocument<CalendarEvent>
export const CalendarEventSchema = SchemaFactory.createForClass(CalendarEvent)

CalendarEventSchema.index({ 'slug.vi': 1 }, { unique: true })
CalendarEventSchema.index({ 'slug.en': 1 }, { unique: true })
CalendarEventSchema.index({ status: 1, startAt: 1, _id: 1 })
CalendarEventSchema.index({ startAt: -1, _id: -1 })
CalendarEventSchema.index({ 'speakers.memberId': 1 })

import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose'
import { HydratedDocument } from 'mongoose'

export enum ContactStatus {
  New = 'new',
  InProgress = 'in_progress',
  Resolved = 'resolved'
}

/** A message mailed to the sender of the request. */
@Schema({ _id: false })
export class ContactReply {
  @Prop({ required: true, maxlength: 200 }) subject: string
  @Prop({ required: true, maxlength: 10_000 }) message: string
  /** The name of the user at the time, kept even if the account is removed. */
  @Prop({ required: true }) sentBy: string
  @Prop({ required: true }) sentAt: Date
}

const ContactReplySchema = SchemaFactory.createForClass(ContactReply)

@Schema({ timestamps: true, versionKey: false })
export class Contact {
  createdAt: Date
  updatedAt: Date

  @Prop({ required: true, trim: true, maxlength: 150 })
  name: string

  @Prop({ required: true, trim: true, lowercase: true, maxlength: 254 })
  email: string

  @Prop({ trim: true, maxlength: 30 }) phone?: string
  @Prop({ trim: true, maxlength: 200 }) company?: string

  @Prop({ required: true, trim: true, maxlength: 100 }) subject: string
  @Prop({ required: true, trim: true, maxlength: 5000 }) message: string

  @Prop({ enum: ContactStatus, default: ContactStatus.New }) status: ContactStatus
  @Prop({ trim: true, maxlength: 2000 }) note?: string

  /** Oldest first. */
  @Prop({ type: [ContactReplySchema], default: [] }) replies: ContactReply[]
}

export type ContactDocument = HydratedDocument<Contact>
export const ContactSchema = SchemaFactory.createForClass(Contact)

// The list, newest first, with or without a status.
ContactSchema.index({ createdAt: -1, _id: -1 })
ContactSchema.index({ status: 1, createdAt: -1, _id: -1 })

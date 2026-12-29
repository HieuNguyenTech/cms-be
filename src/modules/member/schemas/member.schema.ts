import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose'
import { HydratedDocument, SchemaTypes, Types } from 'mongoose'

export enum ApplicantType {
  Organization = 'organization',
  Individual = 'individual'
}

export enum MemberField {
  Breeding = 'breeding',
  Production = 'production',
  Trading = 'trading',
  Trade = 'trade',
  Other = 'other'
}

/** An application starts as `pending`. Only an `approved` one is a member. */
export enum MemberStatus {
  Pending = 'pending',
  Reviewing = 'reviewing',
  NeedsInfo = 'needs_info',
  Approved = 'approved',
  Rejected = 'rejected'
}

/** `existing`: the email already had an account, which was left as it was. */
export enum MemberAccount {
  Created = 'created',
  Existing = 'existing'
}

/** Of the mail that carries the password. */
export enum InvitationStatus {
  Sent = 'sent',
  Failed = 'failed',
  NotConfigured = 'not_configured',
  /** No mail: the account has the default password of MEMBER_DEFAULT_PASSWORD. */
  DefaultPassword = 'default_password'
}

/** One text per website language. Older profiles hold a plain string, read as Vietnamese. */
export type ProfileText = string | { vi?: string; en?: string }

export interface ProfileRepresentative {
  name?: string
  title?: ProfileText
  image?: string
}

/** What a member adds for the website. Validated by `MemberProfileDto`. */
export interface MemberProfile {
  about?: ProfileText
  activity?: ProfileText
  address?: ProfileText
  website?: string
  publicEmail?: string
  publicPhone?: string
  representatives?: ProfileRepresentative[]
  profileImage?: string
  /** Logo of a company. */
  logo?: string
  /** Older profiles have one representative; read as the first of `representatives`. */
  representative?: string
  representativeTitle?: string
  circulatingCount?: number
  protectedCount?: number
  agentProvinceCount?: number
}

/** A file of the application. It is private: only the office may download it. */
@Schema({ versionKey: false })
export class MemberAttachment {
  _id: Types.ObjectId
  @Prop({ required: true, trim: true, maxlength: 255 }) originalName: string
  @Prop({ required: true }) storedName: string
  @Prop({ required: true, min: 1 }) size: number
}

export const MemberAttachmentSchema = SchemaFactory.createForClass(MemberAttachment)

@Schema({ timestamps: true, versionKey: false })
export class Member {
  createdAt: Date
  updatedAt: Date

  @Prop({ required: true, enum: ApplicantType })
  applicantType: ApplicantType

  /** The business name, or the full name of an individual. */
  @Prop({ required: true, trim: true, maxlength: 200 })
  name: string

  @Prop({ trim: true, lowercase: true, unique: true, sparse: true, index: true })
  slug?: string

  /** Organisations only. */
  @Prop({ trim: true, maxlength: 20 }) taxCode?: string
  /** Only on older applications; the representatives are now in `profile`. */
  @Prop({ trim: true, maxlength: 150 }) representative?: string
  @Prop({ trim: true, maxlength: 150 }) position?: string

  @Prop({ required: true, trim: true, lowercase: true, maxlength: 254, index: true })
  email: string

  @Prop({ required: true, trim: true, maxlength: 30 })
  phone: string

  @Prop({ trim: true, maxlength: 100 }) province?: string
  @Prop({ enum: MemberField }) field?: MemberField
  @Prop({ trim: true, maxlength: 5000 }) introduction?: string

  @Prop({ type: [MemberAttachmentSchema], default: [] })
  attachments: MemberAttachment[]

  @Prop({ enum: MemberStatus, default: MemberStatus.Pending })
  status: MemberStatus

  /** Internal to the office. */
  @Prop({ trim: true, maxlength: 2000 }) note?: string

  /** Why the office refused, and whether the mail saying so went out. Set while `rejected`. */
  @Prop({ trim: true, maxlength: 2000 }) rejectionReason?: string
  @Prop({ enum: InvitationStatus }) rejectionMailStatus?: InvitationStatus

  /** Set while the status is `approved`. */
  @Prop() approvedAt?: Date

  @Prop({ enum: MemberAccount }) account?: MemberAccount
  /** The account created for this member. */
  @Prop({ type: SchemaTypes.ObjectId, index: true }) userId?: Types.ObjectId
  @Prop({ enum: InvitationStatus }) invitationStatus?: InvitationStatus
  @Prop() invitationSentAt?: Date

  /** Set by the office, like `joinedYear`. */
  @Prop({ type: [String], default: [], index: true }) branches: string[]
  /** Older records have one branch; moved into `branches` when the application starts. */
  @Prop({ trim: true, maxlength: 150 }) branch?: string
  @Prop({ min: 1900, max: 2100 }) joinedYear?: number

  @Prop({ type: Object }) profile?: MemberProfile
}

export type MemberDocument = HydratedDocument<Member>
export const MemberSchema = SchemaFactory.createForClass(Member)
// The public directory and the members of a branch, by name.
MemberSchema.index({ status: 1, applicantType: 1, name: 1, _id: 1 })
// The speakers to pick from, by name.
MemberSchema.index({ status: 1, name: 1, _id: 1 })
// The list of the office, newest first, with or without a status.
MemberSchema.index({ createdAt: -1, _id: -1 })
MemberSchema.index({ status: 1, createdAt: -1, _id: -1 })

import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose'
import { HydratedDocument, SchemaTypes, Types } from 'mongoose'

/** How many deputy heads a branch may have. */
export const MAX_BRANCH_DEPUTIES = 10

export enum BranchStatus {
  Active = 'active',
  Inactive = 'inactive'
}

/** Names differ by more than their letter case: `Sông Hồng` and `sông hồng` are one branch. */
export const BRANCH_NAME_COLLATION = { locale: 'vi', strength: 2 } as const

/** The stored form of a name: composed characters, single spaces. */
export const toBranchName = (value: string) => value.normalize('NFC').replace(/\s+/g, ' ').trim()

/**
 * Who holds an office of a branch: picked among the members, or typed in. The details are copied
 * when the branch is saved, and may differ from the member's: another person of the business.
 */
@Schema({ _id: false })
export class BranchOfficer {
  /** Absent for a person who was typed in. */
  @Prop({ type: SchemaTypes.ObjectId }) memberId?: Types.ObjectId
  @Prop({ required: true, trim: true, maxlength: 150 }) name: string
  @Prop({ trim: true, maxlength: 30 }) phone?: string
  @Prop({ trim: true, lowercase: true, maxlength: 254 }) email?: string
}

export const BranchOfficerSchema = SchemaFactory.createForClass(BranchOfficer)

/** A branch of the association. A member belongs to it through `Member.branches`, which holds the names. */
@Schema({ timestamps: true, versionKey: false })
export class Branch {
  createdAt: Date
  updatedAt: Date

  @Prop({ required: true, trim: true, maxlength: 150 })
  name: string

  @Prop({ enum: BranchStatus, default: BranchStatus.Active })
  status: BranchStatus

  /** The head of the branch. */
  @Prop({ type: BranchOfficerSchema }) leader?: BranchOfficer
  @Prop({ type: [BranchOfficerSchema], default: [] }) deputies: BranchOfficer[]

  /** The area and the fields the branch works in. */
  @Prop({ trim: true, maxlength: 2000 }) scope?: string
  @Prop({ trim: true, maxlength: 30 }) phone?: string
  @Prop({ trim: true, lowercase: true, maxlength: 254 }) email?: string
  @Prop({ trim: true, maxlength: 2000 }) description?: string
}

export type BranchDocument = HydratedDocument<Branch>
export const BranchSchema = SchemaFactory.createForClass(Branch)
BranchSchema.index({ name: 1 }, { unique: true, collation: BRANCH_NAME_COLLATION })
// The offices to clear when a member is deleted.
BranchSchema.index({ 'leader.memberId': 1 })
BranchSchema.index({ 'deputies.memberId': 1 })

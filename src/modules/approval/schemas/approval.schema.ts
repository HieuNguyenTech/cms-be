import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose'
import { HydratedDocument, SchemaTypes, Types } from 'mongoose'
import { ApprovalStatus, ApprovalType } from '../approval.types'

/** One request of a member. A request that was decided is kept, as the history. */
@Schema({ timestamps: true, versionKey: false })
export class Approval {
  createdAt: Date
  updatedAt: Date

  @Prop({ type: String, required: true, enum: ApprovalType }) type: ApprovalType
  @Prop({ required: true }) targetId: string
  @Prop({ required: true }) key: string
  @Prop({ type: SchemaTypes.ObjectId, required: true, index: true }) memberId: Types.ObjectId
  @Prop({ required: true }) memberName: string
  /** The account that is told the result. */
  @Prop({ required: true }) userId: string
  /** Copied, so that the history still reads after the record is gone. */
  @Prop({ default: '' }) title: string
  @Prop({ trim: true, maxlength: 1000 }) note?: string
  /** What the member said when taking it back. */
  @Prop({ trim: true, maxlength: 1000 }) withdrawNote?: string
  @Prop() revision?: number

  @Prop({ type: String, enum: ApprovalStatus, default: ApprovalStatus.Pending }) status: ApprovalStatus
  /** Why it was rejected; shown to the member. */
  @Prop({ trim: true, maxlength: 1000 }) reason?: string
  @Prop() reviewedBy?: string
  @Prop() reviewedAt?: Date
}

export type ApprovalDocument = HydratedDocument<Approval>
export const ApprovalSchema = SchemaFactory.createForClass(Approval)
ApprovalSchema.index(
  { type: 1, key: 1 },
  { unique: true, partialFilterExpression: { status: ApprovalStatus.Pending } }
)
ApprovalSchema.index({ type: 1, status: 1, createdAt: -1, _id: -1 })
ApprovalSchema.index({ userId: 1, createdAt: -1, _id: -1 })

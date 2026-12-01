import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose'
import { HydratedDocument, SchemaTypes, Types } from 'mongoose'

export enum CropGroup {
  Rice = 'rice',
  Maize = 'maize',
  Vegetable = 'vegetable',
  Fruit = 'fruit',
  Legume = 'legume',
  Other = 'other'
}

/** How the variety may be circulated. */
export enum CirculationForm {
  Recognised = 'recognised',
  SelfDeclared = 'self_declared',
  Protected = 'protected'
}

export enum Validity {
  Valid = 'valid',
  Expired = 'expired'
}

/** Only an `approved` variety is on the website. Every change by its owner makes it `pending` again. */
export enum ReviewStatus {
  Pending = 'pending',
  Approved = 'approved',
  Rejected = 'rejected'
}

/** The decision file. */
@Schema({ _id: false, versionKey: false })
export class VarietyDocumentFile {
  @Prop({ required: true, trim: true, maxlength: 255 }) originalName: string
  @Prop({ required: true }) storedName: string
  @Prop({ required: true, min: 1 }) size: number
}

export const VarietyDocumentFileSchema = SchemaFactory.createForClass(VarietyDocumentFile)

@Schema({ timestamps: true, versionKey: false })
export class Variety {
  createdAt: Date
  updatedAt: Date

  /** The member who owns it. */
  @Prop({ type: SchemaTypes.ObjectId, required: true })
  memberId: Types.ObjectId

  @Prop({ required: true, trim: true, maxlength: 200 }) name: string
  @Prop({ required: true, trim: true, maxlength: 50 }) code: string
  @Prop({ required: true, enum: CropGroup }) cropGroup: CropGroup
  @Prop({ required: true, trim: true, maxlength: 200 }) species: string
  @Prop({ required: true, enum: CirculationForm }) form: CirculationForm
  @Prop({ trim: true, maxlength: 300 }) author?: string
  @Prop({ trim: true, maxlength: 100 }) decisionNumber?: string
  /** A calendar date, as `YYYY-MM-DD`. */
  @Prop() issuedOn?: string
  @Prop({ trim: true, maxlength: 100 }) growthDuration?: string
  @Prop({ trim: true, maxlength: 100 }) averageYield?: string
  @Prop({ trim: true, maxlength: 300 }) region?: string
  @Prop({ required: true, enum: Validity, default: Validity.Valid }) validity: Validity

  @Prop({ type: VarietyDocumentFileSchema }) document?: VarietyDocumentFile

  @Prop({ enum: ReviewStatus, default: ReviewStatus.Pending }) status: ReviewStatus
  @Prop({ trim: true, maxlength: 1000 }) rejectReason?: string
  /** Grows with every change by the owner, so that a review is of what the reviewer saw. */
  @Prop({ default: 1 }) revision: number
}

export type VarietyDocument = HydratedDocument<Variety>
export const VarietySchema = SchemaFactory.createForClass(Variety)
// The varieties of a member, the approved ones first used by the website.
VarietySchema.index({ memberId: 1, status: 1 })
// The review list of the office, last changed first, with or without a status.
VarietySchema.index({ updatedAt: -1, _id: -1 })
VarietySchema.index({ status: 1, updatedAt: -1, _id: -1 })

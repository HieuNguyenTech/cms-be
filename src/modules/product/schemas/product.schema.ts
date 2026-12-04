import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose'
import { HydratedDocument, SchemaTypes, Types } from 'mongoose'

/** How the product may be circulated. */
export enum CirculationForm {
  Recognised = 'recognised',
  SelfDeclared = 'self_declared',
  Protected = 'protected'
}

export enum Validity {
  Valid = 'valid',
  Expired = 'expired'
}

/** A new or changed product is a `draft` until its owner submits it; only an `approved` one can be shown on the website. */
export enum ProductStatus {
  Draft = 'draft',
  Pending = 'pending',
  Approved = 'approved',
  Rejected = 'rejected'
}

/** The decision file. */
@Schema({ _id: false, versionKey: false })
export class ProductDocumentFile {
  @Prop({ required: true, trim: true, maxlength: 255 }) originalName: string
  @Prop({ required: true }) storedName: string
  @Prop({ required: true, min: 1 }) size: number
}

export const ProductDocumentFileSchema = SchemaFactory.createForClass(ProductDocumentFile)

/**
 * A product of a member. It starts as a plant variety; the fields of trade (price, images...) are
 * added when products are sold.
 */
@Schema({ timestamps: true, versionKey: false })
export class Product {
  createdAt: Date
  updatedAt: Date

  /** The member who owns it. */
  @Prop({ type: SchemaTypes.ObjectId, required: true })
  memberId: Types.ObjectId

  @Prop({ type: SchemaTypes.ObjectId, required: true })
  categoryId: Types.ObjectId

  @Prop({ required: true, trim: true, maxlength: 200 }) name: string
  @Prop({ required: true, trim: true, maxlength: 50 }) code: string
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

  @Prop({ type: ProductDocumentFileSchema }) document?: ProductDocumentFile

  @Prop({ enum: ProductStatus, default: ProductStatus.Draft }) status: ProductStatus
  @Prop({ trim: true, maxlength: 1000 }) rejectReason?: string
  /**
   * Whether an approved product is on the website. Without a default on purpose: a product from
   * before this field has none, and stays shown.
   */
  @Prop() isPublished?: boolean
  /** Grows with every change by the owner, so that a review is of what the reviewer saw. */
  @Prop({ default: 1 }) revision: number
}

export type ProductDocument = HydratedDocument<Product>
export const ProductSchema = SchemaFactory.createForClass(Product)
ProductSchema.index({ memberId: 1, status: 1 })
ProductSchema.index({ categoryId: 1, status: 1 })
// The review list of the office, last changed first, with or without a status.
ProductSchema.index({ updatedAt: -1, _id: -1 })
ProductSchema.index({ status: 1, updatedAt: -1, _id: -1 })

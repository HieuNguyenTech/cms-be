import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose'
import { HydratedDocument } from 'mongoose'
import {
  LEGAL_DOCUMENT_STATUSES,
  LEGAL_DOCUMENT_TYPES,
  LegalDocumentStatus,
  LegalDocumentType
} from '../legal.types'

@Schema({ _id: false })
export class LegalDocumentOutline {
  /** `Chương I`, `Điều 5`... */
  @Prop({ type: String, default: '', trim: true })
  label: string

  @Prop({ type: String, required: true, trim: true })
  title: string
}

/** A link to a document that is not kept in this system. */
@Schema({ _id: false })
export class LegalDocumentReference {
  @Prop({ type: String, required: true, trim: true })
  title: string

  @Prop({ type: String, required: true, trim: true })
  url: string
}

@Schema({ timestamps: true, versionKey: false })
export class LegalDocument {
  /** Address of the document on the website, made from the title. */
  @Prop({ type: String, required: true, unique: true, trim: true })
  slug: string

  @Prop({ type: String, required: true, trim: true })
  title: string

  /** `31/2018/QH14` */
  @Prop({ type: String, default: '', trim: true })
  number: string

  @Prop({ type: String, enum: LEGAL_DOCUMENT_TYPES, default: 'other' })
  type: LegalDocumentType

  @Prop({ type: String, enum: LEGAL_DOCUMENT_STATUSES, default: 'effective' })
  status: LegalDocumentStatus

  /** Who issued it: `Quốc hội`. */
  @Prop({ type: String, default: '', trim: true })
  issuer: string

  @Prop({ type: String, default: null })
  issuedDate: string | null

  @Prop({ type: String, default: null })
  effectiveDate: string | null

  /** "Phạm vi điều chỉnh". */
  @Prop({ type: String, default: '', trim: true })
  scope: string

  /** "Bố cục văn bản". */
  @Prop({ type: [LegalDocumentOutline], default: [] })
  outline: LegalDocumentOutline[]

  @Prop({ type: String, default: '', trim: true })
  pdfUrl: string

  @Prop({ type: String, default: '', trim: true })
  wordUrl: string

  /** "Tài liệu liên quan": ids of documents kept in this system. */
  @Prop({ type: [String], default: [] })
  related: string[]

  /** "Tài liệu tham chiếu": links to documents kept elsewhere. */
  @Prop({ type: [LegalDocumentReference], default: [] })
  references: LegalDocumentReference[]
}

export type LegalDocumentHydrated = HydratedDocument<LegalDocument>
export const LegalDocumentSchema = SchemaFactory.createForClass(LegalDocument)

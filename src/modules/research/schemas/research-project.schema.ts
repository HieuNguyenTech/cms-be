import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose'
import { HydratedDocument, SchemaTypes, Types } from 'mongoose'
import { LocalizedText, LocalizedTextSchema } from '../../association/schemas/localized-text.schema'
import {
  RESEARCH_RECORD_APPROVAL_STATUSES,
  RESEARCH_PROJECT_STATUSES,
  ResearchApprovalStatus,
  ResearchProjectStatus
} from '../research.types'

/** One row of "Tiến độ thực hiện". */
@Schema({ _id: false })
export class ResearchProjectProgress {
  @Prop({ type: Number, required: true })
  year: number

  @Prop({ type: LocalizedTextSchema, default: () => ({}) })
  title: LocalizedText

  @Prop({ type: String, enum: RESEARCH_PROJECT_STATUSES, default: 'planned' })
  status: ResearchProjectStatus
}

@Schema({ timestamps: true, versionKey: false })
export class ResearchProject {
  /** The member who wrote it. Absent for records of the office. */
  @Prop({ type: SchemaTypes.ObjectId, index: true })
  memberId?: Types.ObjectId

  /** Address of the project on the website, made from the title. */
  @Prop({ type: String, required: true, unique: true, trim: true })
  slug: string

  /** "Mã đề tài": `ĐT-2026-01`. */
  @Prop({ type: String, default: '', trim: true })
  code: string

  @Prop({ type: LocalizedTextSchema, default: () => ({}) })
  title: LocalizedText

  @Prop({ type: String, enum: RESEARCH_PROJECT_STATUSES, default: 'planned' })
  status: ResearchProjectStatus

  /** "Lĩnh vực": `Chọn tạo giống`. */
  @Prop({ type: LocalizedTextSchema, default: () => ({}) })
  field: LocalizedText

  /** "Chủ nhiệm". */
  @Prop({ type: String, default: '', trim: true })
  leader: string

  /** "Đơn vị chủ trì". */
  @Prop({ type: LocalizedTextSchema, default: () => ({}) })
  hostOrganization: LocalizedText

  @Prop({ type: Number, default: null })
  startYear: number | null

  @Prop({ type: Number, default: null })
  endYear: number | null

  /** "Mục tiêu". */
  @Prop({ type: LocalizedTextSchema, default: () => ({}) })
  objective: LocalizedText

  /** "Nội dung chính". */
  @Prop({ type: [LocalizedTextSchema], default: [] })
  contents: LocalizedText[]

  /** "Tiến độ thực hiện". */
  @Prop({ type: [ResearchProjectProgress], default: [] })
  progress: ResearchProjectProgress[]

  /** "Tải thuyết minh (PDF)". */
  @Prop({ type: String, default: '', trim: true })
  pdfUrl: string

  /** "Đề tài liên quan": ids of projects kept in this system. */
  @Prop({ type: [String], default: [] })
  related: string[]

  /** The editor's switch: show it on the website once approved. */
  @Prop({ type: Boolean, default: false })
  isPublished: boolean

  /** Only an admin with `research:approve` can change it. */
  @Prop({ type: String, enum: RESEARCH_RECORD_APPROVAL_STATUSES, default: 'pending' })
  approvalStatus: ResearchApprovalStatus

  /** Why it was rejected. */
  @Prop({ type: String, default: '', trim: true })
  approvalNote: string

  @Prop({ type: String, default: null })
  approvedBy: string | null

  @Prop({ type: Date, default: null })
  approvedAt: Date | null
}

export type ResearchProjectHydrated = HydratedDocument<ResearchProject>
export const ResearchProjectSchema = SchemaFactory.createForClass(ResearchProject)

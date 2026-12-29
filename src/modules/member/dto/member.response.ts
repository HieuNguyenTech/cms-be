import {
  ApplicantType,
  InvitationStatus,
  MemberAccount,
  MemberDocument,
  MemberField,
  MemberStatus
} from '../schemas/member.schema'
import { joinedYear, LocalizedProfileText, localizedText } from './member-profile.response'

/** What the applicant gets back. The submitted details are not echoed. */
export class MemberApplicationResponse {
  id: string
  status: MemberStatus
  createdAt: Date

  static from(member: MemberDocument): MemberApplicationResponse {
    return { id: member.id, status: member.status, createdAt: member.createdAt }
  }
}

/** The public directory: no contact details, tax code or files. */
export class MemberDirectoryResponse {
  id: string
  slug?: string
  name: string
  province?: string
  field?: MemberField
  introduction?: string
  activity: LocalizedProfileText
  branches: string[]
  approvedAt?: Date
  joinedYear?: number
  logo?: string
  publicPhone?: string
  publicEmail?: string
  website?: string

  static from(member: MemberDocument): MemberDirectoryResponse {
    return {
      id: member.id,
      slug: member.slug,
      name: member.name,
      province: member.province,
      field: member.field,
      introduction: member.introduction,
      activity: localizedText(member.profile?.activity),
      branches: [...member.branches],
      approvedAt: member.approvedAt,
      joinedYear: joinedYear(member),
      logo: member.profile?.logo || undefined,
      publicPhone: member.profile?.publicPhone || undefined,
      publicEmail: member.profile?.publicEmail || undefined,
      website: member.profile?.website || undefined
    }
  }
}

export class MemberAttachmentResponse {
  id: string
  originalName: string
  size: number
  /** Needs the `member:read` permission. */
  url: string
}

export class MemberResponse {
  id: string
  applicantType: ApplicantType
  name: string
  taxCode?: string
  representative?: string
  position?: string
  email: string
  phone: string
  province?: string
  field?: MemberField
  introduction?: string
  attachments: MemberAttachmentResponse[]
  status: MemberStatus
  note?: string
  rejectionReason?: string
  rejectionMailStatus?: InvitationStatus
  approvedAt?: Date
  createdAt: Date
  updatedAt: Date
  account?: MemberAccount
  invitationStatus?: InvitationStatus
  invitationSentAt?: Date
  branches: string[]
  joinedYear?: number

  static from(member: MemberDocument): MemberResponse {
    return {
      id: member.id,
      applicantType: member.applicantType,
      name: member.name,
      taxCode: member.taxCode,
      representative: member.representative,
      position: member.position,
      email: member.email,
      phone: member.phone,
      province: member.province,
      field: member.field,
      introduction: member.introduction,
      attachments: member.attachments.map((attachment) => ({
        id: attachment._id.toString(),
        originalName: attachment.originalName,
        size: attachment.size,
        url: `/members/${member.id}/attachments/${attachment._id.toString()}`
      })),
      status: member.status,
      note: member.note,
      rejectionReason: member.rejectionReason,
      rejectionMailStatus: member.rejectionMailStatus,
      approvedAt: member.approvedAt,
      createdAt: member.createdAt,
      account: member.account,
      invitationStatus: member.invitationStatus,
      invitationSentAt: member.invitationSentAt,
      branches: [...member.branches],
      joinedYear: member.joinedYear,
      updatedAt: member.updatedAt
    }
  }
}

export class MemberImportResponse {
  created: number
  /** `row` counts the members sent from 1. */
  failed: { row: number; email: string; message: string }[]
}

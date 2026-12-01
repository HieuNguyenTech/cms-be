import { ApplicantType, MemberDocument, MemberField, MemberProfile } from '../schemas/member.schema'

/** What a member sees of their own record: no internal note, files or account details. */
export class OwnProfileResponse {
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
  branch?: string
  joinedYear?: number
  profile: MemberProfile

  static from(member: MemberDocument): OwnProfileResponse {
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
      branch: member.branch,
      joinedYear: joinedYear(member),
      profile: member.profile ?? {}
    }
  }
}

/** The year the office recorded, else the year of the approval. */
export const joinedYear = (member: MemberDocument) => member.joinedYear ?? member.approvedAt?.getFullYear()

export class RelatedMemberResponse {
  id: string
  name: string
  province?: string

  static from(member: MemberDocument): RelatedMemberResponse {
    return { id: member.id, name: member.name, province: member.province }
  }
}

/** The page of a member on the website. Contact details are the ones the member chose to show. */
export class PublicProfileResponse {
  id: string
  name: string
  taxCode?: string
  province?: string
  field?: MemberField
  introduction?: string
  branch?: string
  joinedYear?: number
  profile: MemberProfile
  related: RelatedMemberResponse[]

  static from(member: MemberDocument, related: MemberDocument[]): PublicProfileResponse {
    return {
      id: member.id,
      name: member.name,
      taxCode: member.taxCode,
      province: member.province,
      field: member.field,
      introduction: member.introduction,
      branch: member.branch,
      joinedYear: joinedYear(member),
      profile: member.profile ?? {},
      related: related.map(RelatedMemberResponse.from)
    }
  }
}

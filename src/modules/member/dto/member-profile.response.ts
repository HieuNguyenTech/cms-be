import {
  ApplicantType,
  MemberDocument,
  MemberField,
  MemberProfile,
  ProfileText
} from '../schemas/member.schema'

/** One text per website language. */
export interface LocalizedProfileText {
  vi: string
  en: string
}

export interface PublicProfile {
  about: LocalizedProfileText
  activity: LocalizedProfileText
  address: LocalizedProfileText
  website?: string
  publicEmail?: string
  publicPhone?: string
  representatives: { name: string; title: LocalizedProfileText; image?: string }[]
  profileImage?: string
  logo?: string
  circulatingCount?: number
  protectedCount?: number
  agentProvinceCount?: number
}

export const localizedText = (text?: ProfileText): LocalizedProfileText =>
  typeof text === 'string' ? { vi: text, en: '' } : { vi: text?.vi ?? '', en: text?.en ?? '' }

/** The profile as it is served, whatever way it was saved. */
export function toPublicProfile(profile: MemberProfile = {}): PublicProfile {
  const { representative, representativeTitle, representatives, ...rest } = profile
  return {
    ...rest,
    about: localizedText(profile.about),
    activity: localizedText(profile.activity),
    address: localizedText(profile.address),
    representatives: (
      representatives ?? (representative ? [{ name: representative, title: representativeTitle }] : [])
    ).map((person) => ({
      name: person.name ?? '',
      title: localizedText(person.title),
      image: person.image || undefined
    }))
  }
}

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
  branches: string[]
  joinedYear?: number
  profile: PublicProfile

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
      branches: [...member.branches],
      joinedYear: joinedYear(member),
      profile: toPublicProfile(member.profile)
    }
  }
}

/** The year the office recorded, else the year of the approval. */
export const joinedYear = (member: MemberDocument) => member.joinedYear ?? member.approvedAt?.getFullYear()

export class RelatedMemberResponse {
  id: string
  slug?: string
  name: string
  province?: string

  static from(member: MemberDocument): RelatedMemberResponse {
    return { id: member.id, slug: member.slug, name: member.name, province: member.province }
  }
}

/** The page of a member on the website. Contact details are the ones the member chose to show. */
export class PublicProfileResponse {
  id: string
  slug?: string
  name: string
  taxCode?: string
  province?: string
  field?: MemberField
  introduction?: string
  branches: string[]
  joinedYear?: number
  profile: PublicProfile
  related: RelatedMemberResponse[]

  static from(member: MemberDocument, related: MemberDocument[]): PublicProfileResponse {
    return {
      id: member.id,
      slug: member.slug,
      name: member.name,
      taxCode: member.taxCode,
      province: member.province,
      field: member.field,
      introduction: member.introduction,
      branches: [...member.branches],
      joinedYear: joinedYear(member),
      profile: toPublicProfile(member.profile),
      related: related.map(RelatedMemberResponse.from)
    }
  }
}

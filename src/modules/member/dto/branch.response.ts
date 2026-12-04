import { BranchDocument, BranchOfficer, BranchStatus } from '../schemas/branch.schema'
import { LocalizedProfileText, localizedText } from './member-profile.response'
import { ApplicantType, MemberDocument } from '../schemas/member.schema'

export class BranchOfficerResponse {
  /** Absent for a person who was typed in. */
  memberId?: string
  name: string
  phone?: string
  email?: string

  static from({ memberId, name, phone, email }: BranchOfficer): BranchOfficerResponse {
    return {
      memberId: memberId?.toString(),
      name,
      phone: phone ?? undefined,
      email: email ?? undefined
    }
  }
}

export class BranchResponse {
  id: string
  name: string
  status: BranchStatus
  leader?: BranchOfficerResponse
  deputies: BranchOfficerResponse[]
  scope?: string
  phone?: string
  email?: string
  description?: string
  /** Approved members only. */
  memberCount: number
  createdAt: Date
  updatedAt: Date

  static from({ branch, memberCount }: { branch: BranchDocument; memberCount: number }): BranchResponse {
    return {
      id: branch.id,
      name: branch.name,
      status: branch.status,
      leader: branch.leader ? BranchOfficerResponse.from(branch.leader) : undefined,
      deputies: branch.deputies.map((deputy) => BranchOfficerResponse.from(deputy)),
      scope: branch.scope ?? undefined,
      phone: branch.phone ?? undefined,
      email: branch.email ?? undefined,
      description: branch.description ?? undefined,
      memberCount,
      createdAt: branch.createdAt,
      updatedAt: branch.updatedAt
    }
  }
}

/** Public branch card: excludes internal officer and audit details. */
export class PublicBranchResponse {
  id: string
  name: string
  status: BranchStatus
  scope?: string
  phone?: string
  email?: string
  description?: string
  memberCount: number
  leader?: { name: string }
  deputies: { name: string }[]

  static from({
    branch,
    memberCount
  }: {
    branch: BranchDocument
    memberCount: number
  }): PublicBranchResponse {
    return {
      id: branch.id,
      name: branch.name,
      status: branch.status,
      scope: branch.scope ?? undefined,
      phone: branch.phone ?? undefined,
      email: branch.email ?? undefined,
      description: branch.description ?? undefined,
      memberCount,
      leader: branch.leader ? { name: branch.leader.name } : undefined,
      deputies: branch.deputies.map((deputy) => ({ name: deputy.name }))
    }
  }
}

export class PublicBranchMemberResponse {
  id: string
  name: string
  province?: string
  activity: LocalizedProfileText
  branches: string[]
  joinedYear?: number

  static from(member: MemberDocument): PublicBranchMemberResponse {
    return {
      id: member.id,
      name: member.name,
      province: member.province,
      activity: localizedText(member.profile?.activity),
      branches: [...member.branches],
      joinedYear: member.joinedYear
    }
  }
}

/** A member as a branch lists it: no files, note or account details. */
export class BranchMemberResponse {
  id: string
  applicantType: ApplicantType
  name: string
  email: string
  phone: string
  province?: string
  /** The branches the member is in now. */
  branches: string[]

  static from(member: MemberDocument): BranchMemberResponse {
    return {
      id: member.id,
      applicantType: member.applicantType,
      name: member.name,
      email: member.email,
      phone: member.phone,
      province: member.province,
      branches: [...member.branches]
    }
  }
}

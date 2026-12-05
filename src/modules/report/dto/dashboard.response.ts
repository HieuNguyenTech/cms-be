import type { ApprovalType } from '../../approval/approval.types'
import type { MemberField, MemberStatus } from '../../member/schemas/member.schema'

/** `month` is `YYYY-MM`, in Vietnam time. */
export interface MonthCount {
  month: string
  total: number
}

export interface MemberReport {
  /** Approved members. */
  total: number
  newThisMonth: number
  newLastMonth: number
  /** Applications the office has not decided yet. */
  pending: number
  /** The last 12 months, oldest first. */
  applications: MonthCount[]
  approvals: MonthCount[]
  /** Approved members. `null` is for those without a field. */
  byField: { field: MemberField | null; total: number }[]
  recent: { id: string; name: string; email: string; status: MemberStatus; createdAt: Date }[]
}

/** A section is `null` when the user may not read it. */
export interface DashboardResponse {
  members: MemberReport | null
  approvals: { total: number; byType: Partial<Record<ApprovalType, number>> } | null
  contacts: { new: number } | null
  /** Published records of the last 6 months, by the month they were created. */
  content: { posts: MonthCount[] | null; events: MonthCount[] | null }
}

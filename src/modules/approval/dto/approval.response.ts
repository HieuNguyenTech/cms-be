import { ApprovalStatus, ApprovalType } from '../approval.types'
import { ApprovalDocument } from '../schemas/approval.schema'

/** One request opened by a reviewer. */
export interface ApprovalReviewResponse {
  approval: ApprovalResponse
  record: object | null
  history: (ApprovalResponse & { reviewerName: string })[]
}

/** Also sent over the socket, so it holds no contact details. */
export class ApprovalResponse {
  id: string
  type: ApprovalType
  targetId: string
  memberId: string
  memberName: string
  title: string
  note: string
  withdrawNote: string
  status: ApprovalStatus
  reason: string
  submittedAt: string
  reviewedAt: string | null

  static from(approval: ApprovalDocument): ApprovalResponse {
    return {
      id: approval.id as string,
      type: approval.type,
      targetId: approval.targetId,
      memberId: approval.memberId.toString(),
      memberName: approval.memberName,
      title: approval.title,
      note: approval.note ?? '',
      withdrawNote: approval.withdrawNote ?? '',
      status: approval.status,
      reason: approval.reason ?? '',
      submittedAt: approval.createdAt.toISOString(),
      reviewedAt: approval.reviewedAt?.toISOString() ?? null
    }
  }
}

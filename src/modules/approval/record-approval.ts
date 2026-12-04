import { ApprovalStatus, ApprovalType } from './approval.types'
import { ApprovalResponse } from './dto/approval.response'
import { ApprovalService } from './services/approval.service'

/** How the review of what a member wrote went. Empty for a record of the office. */
export interface RecordApproval {
  approvalStatus?: 'draft' | 'pending' | 'approved' | 'rejected'
  approvalRequest?: ApprovalResponse
}

interface OwnedRecord {
  id?: unknown
  memberId?: unknown
  approvedAt?: Date
}

/** Reads the review of each record, with one query for all of them. */
export async function readApprovals(
  approvals: ApprovalService,
  type: ApprovalType,
  records: OwnedRecord[]
): Promise<(record: OwnedRecord) => RecordApproval> {
  const owned = records.filter((record) => record.memberId).map((record) => record.id as string)
  const latest = await approvals.latestOf(type, owned)
  return (record) => {
    if (!record.memberId) return {}
    const request = latest.get(record.id as string)
    const status = request?.status
    return {
      approvalStatus: record.approvedAt
        ? 'approved'
        : !status || status === ApprovalStatus.Cancelled
          ? 'draft'
          : status,
      approvalRequest: request && ApprovalResponse.from(request)
    }
  }
}

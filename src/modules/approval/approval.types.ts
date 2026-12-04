export enum ApprovalType {
  Blog = 'blog',
  Event = 'event',
  Research = 'research',
  Product = 'product',
  BranchJoin = 'branch_join'
}

export enum ApprovalStatus {
  Pending = 'pending',
  Approved = 'approved',
  Rejected = 'rejected',
  /** Withdrawn by the member, or its subject was deleted. */
  Cancelled = 'cancelled'
}

export type ApprovalDecision = ApprovalStatus.Approved | ApprovalStatus.Rejected

/** What a source knows about the request a member is about to send. */
export interface ApprovalSubject {
  /** The record to be approved; for a request to join, the branch. */
  targetId: string
  /** Only one request of a type may wait per key. */
  key: string
  memberId: string
  memberName: string
  title: string
  /** The content the reviewer will read, for records that carry a revision. */
  revision?: number
}

export interface ApprovalRef {
  targetId: string
  memberId: string
  revision?: number
}

/** Implemented by each module whose records need approval, and registered when it starts. */
export interface ApprovalSource {
  type: ApprovalType
  /** Needed to see and decide these requests. */
  permission: string
  /** Checks that the member may send this request now. */
  prepare(userId: string, targetId: string): Promise<ApprovalSubject>
  /** Runs once the request is stored. */
  submitted?(ref: ApprovalRef): Promise<void>
  approve(ref: ApprovalRef, reviewerId: string): Promise<void>
  reject(ref: ApprovalRef, reason: string, reviewerId: string): Promise<void>
  /** What is to be approved, as it is now, for the reviewer to read. */
  record(ref: ApprovalRef): Promise<object>
  /** Puts the record back as it was before the request. */
  withdrawn?(ref: ApprovalRef): Promise<void>
}

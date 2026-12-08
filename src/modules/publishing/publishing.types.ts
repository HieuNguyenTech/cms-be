export enum PublishingType {
  Blog = 'blog',
  Event = 'event'
}

export enum PublishingStatus {
  /** Waiting for its time, or for its next attempt. */
  Pending = 'pending',
  /** Claimed by a worker. */
  Processing = 'processing',
  Done = 'done',
  /** Gave up: every attempt failed, or the record is gone. */
  Failed = 'failed',
  Cancelled = 'cancelled'
}

/** Implemented by each module whose records can be published on a schedule. */
export interface PublishingTarget {
  type: PublishingType
  /** Needed to schedule, see and cancel. */
  permission: string
  /** The title shown in the list; throws `NotFoundException` when the record is gone. */
  title(id: string): Promise<string>
  /** Publishes the record on the website. Must be safe to run twice. */
  publish(id: string): Promise<void>
}

/** For members: throws unless the record is theirs and approved. */
export type OwnerCheck = (userId: string, id: string) => Promise<void>

/** What a list shows of the planned publishing of one record. */
export interface RecordSchedule {
  id: string
  runAt: string
  status: PublishingStatus
  lastError: string
}

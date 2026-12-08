import { PublishingStatus, PublishingType } from '../publishing.types'
import { PublishingScheduleDocument } from '../schemas/publishing-schedule.schema'

export class PublishingScheduleResponse {
  id: string
  type: PublishingType
  targetId: string
  title: string
  runAt: string
  status: PublishingStatus
  attempts: number
  nextAttemptAt: string
  lastError: string
  executedAt: string | null
  createdAt: string

  static from(job: PublishingScheduleDocument): PublishingScheduleResponse {
    return {
      id: job.id as string,
      type: job.type,
      targetId: job.targetId,
      title: job.title,
      runAt: job.runAt.toISOString(),
      status: job.status,
      attempts: job.attempts,
      nextAttemptAt: job.nextAttemptAt.toISOString(),
      lastError: job.lastError ?? '',
      executedAt: job.executedAt?.toISOString() ?? null,
      createdAt: job.createdAt.toISOString()
    }
  }
}

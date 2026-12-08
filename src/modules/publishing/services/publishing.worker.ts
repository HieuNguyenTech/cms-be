import { HttpException, Injectable, Logger, OnApplicationBootstrap, OnModuleDestroy } from '@nestjs/common'
import { InjectModel } from '@nestjs/mongoose'
import { Model } from 'mongoose'
import { PublishingStatus } from '../publishing.types'
import { PublishingSchedule, PublishingScheduleDocument } from '../schemas/publishing-schedule.schema'
import { PublishingService } from './publishing.service'

/** Looks again at least this often, for jobs another instance created. */
const FALLBACK_MS = 5 * 60_000
/** How long a worker holds a job; one that stops meanwhile lets it go after this. */
const LEASE_MS = 5 * 60_000
const MAX_ATTEMPTS = 5
/** Waits 1, 2, 4, 8… minutes between attempts, at most an hour. */
const BACKOFF_BASE_MS = 60_000
const BACKOFF_MAX_MS = 60 * 60_000
/** Jobs run side by side, so many due at the same minute do not wait in line. */
const CONCURRENCY = 5
/** How many jobs one run takes, so a backlog does not hold the process. */
const BATCH = 200

/**
 * Runs the schedules that are due. It sleeps until the next one is due, and is woken when a
 * schedule changes on this instance. A job is claimed with one atomic update, so with several
 * instances it still runs once.
 */
@Injectable()
export class PublishingWorker implements OnApplicationBootstrap, OnModuleDestroy {
  private readonly logger = new Logger(PublishingWorker.name)
  private timer?: NodeJS.Timeout
  private running = false
  /** Something changed while a run was going: look again once it ends. */
  private again = false
  private stopped = true

  constructor(
    @InjectModel(PublishingSchedule.name) private readonly model: Model<PublishingSchedule>,
    private readonly publishing: PublishingService
  ) {}

  onApplicationBootstrap() {
    if (process.env.PUBLISHING_WORKER === 'off') return
    this.stopped = false
    this.publishing.onChange(() => this.wake())
    this.wake()
  }

  onModuleDestroy() {
    this.stopped = true
    clearTimeout(this.timer)
  }

  /** Runs what is due now, then sleeps until the next job. */
  wake(): void {
    if (this.stopped) return
    if (this.running) {
      this.again = true
      return
    }
    clearTimeout(this.timer)
    void this.tick()
  }

  /** Runs every due job once. Public for tests. */
  async tick(): Promise<void> {
    if (this.running) return
    this.running = true
    try {
      await this.releaseStale()
      let taken = 0
      const lane = async () => {
        while (taken < BATCH) {
          const job = await this.claim()
          if (!job) return
          taken++
          await this.run(job)
        }
      }
      await Promise.all(Array.from({ length: CONCURRENCY }, lane))
      if (taken >= BATCH) this.again = true
    } catch (error) {
      this.logger.error('Publishing run failed', error instanceof Error ? error.stack : error)
    } finally {
      this.running = false
      if (this.again) {
        this.again = false
        this.wake()
      } else {
        await this.sleep()
      }
    }
  }

  private async sleep(): Promise<void> {
    if (this.stopped) return
    const [next] = await this.model
      .find({ status: PublishingStatus.Pending }, { nextAttemptAt: 1 })
      .sort({ nextAttemptAt: 1 })
      .limit(1)
      .lean()
      .exec()
      .catch(() => [])
    const due = next ? next.nextAttemptAt.getTime() - Date.now() : FALLBACK_MS
    const delay = Math.max(0, Math.min(due, FALLBACK_MS))
    clearTimeout(this.timer)
    this.timer = setTimeout(() => this.wake(), delay)
    this.timer.unref?.()
  }

  private claim(): Promise<PublishingScheduleDocument | null> {
    const now = new Date()
    return this.model
      .findOneAndUpdate(
        { status: PublishingStatus.Pending, nextAttemptAt: { $lte: now } },
        {
          status: PublishingStatus.Processing,
          lockedUntil: new Date(now.getTime() + LEASE_MS),
          $inc: { attempts: 1 }
        },
        { new: true, sort: { nextAttemptAt: 1 } }
      )
      .exec()
  }

  /** A job whose worker stopped midway goes back to wait. */
  private async releaseStale(): Promise<void> {
    await this.model
      .updateMany(
        { status: PublishingStatus.Processing, lockedUntil: { $lt: new Date() } },
        { status: PublishingStatus.Pending, nextAttemptAt: new Date(), $unset: { lockedUntil: 1 } }
      )
      .exec()
  }

  private async run(job: PublishingScheduleDocument): Promise<void> {
    try {
      await this.publishing.target(job.type).publish(job.targetId)
      const now = new Date()
      await this.finish(job, {
        status: PublishingStatus.Done,
        executedAt: now,
        finishedAt: now,
        $unset: { lockedUntil: 1, lastError: 1 }
      })
      this.logger.log(`publish ${job.type} ${job.targetId}: done`)
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error)
      // A 4xx (record gone, invalid) will not pass on a later try.
      const permanent = error instanceof HttpException && error.getStatus() < 500
      const giveUp = permanent || job.attempts >= MAX_ATTEMPTS
      const delay = Math.min(BACKOFF_BASE_MS * 2 ** (job.attempts - 1), BACKOFF_MAX_MS)
      await this.finish(job, {
        status: giveUp ? PublishingStatus.Failed : PublishingStatus.Pending,
        lastError: message.slice(0, 1000),
        ...(!giveUp && { nextAttemptAt: new Date(Date.now() + delay) }),
        $unset: { lockedUntil: 1 }
      })
      this.logger.warn(`publish ${job.type} ${job.targetId}: attempt ${job.attempts} failed: ${message}`)
    }
  }

  /** Only while this worker still holds the job: one cancelled meanwhile stays cancelled. */
  private async finish(job: PublishingScheduleDocument, update: object): Promise<void> {
    await this.model.updateOne({ _id: job._id, status: PublishingStatus.Processing }, update).exec()
  }
}

import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  OnModuleInit
} from '@nestjs/common'
import { InjectModel } from '@nestjs/mongoose'
import { Model } from 'mongoose'
import { hasPermissions } from '@app/common/auth/access-policy'
import type { AuthUser } from '@app/common/auth/auth-user'
import { rejectDuplicate } from '@app/common/database/duplicate-key'
import { paginate } from '@app/common/pagination/paginate'
import { Paginated } from '@app/common/pagination/pagination'
import {
  CreatePublishingScheduleDto,
  PublishingScheduleQueryDto,
  UpdatePublishingScheduleDto
} from '../dto/publishing.dto'
import {
  OwnerCheck,
  PublishingStatus,
  PublishingTarget,
  PublishingType,
  RecordSchedule
} from '../publishing.types'
import { PublishingSchedule, PublishingScheduleDocument } from '../schemas/publishing-schedule.schema'

const ALREADY_SCHEDULED = 'This record is already scheduled'

/** Who acts: someone of the office, by permission, or a member, on their own approved record. */
export type PublishingActor = { office: AuthUser } | { memberUserId: string }

/** The schedules. Running them is up to `PublishingWorker`. */
@Injectable()
export class PublishingService implements OnModuleInit {
  private readonly targets = new Map<PublishingType, PublishingTarget>()
  private readonly owners = new Map<PublishingType, OwnerCheck>()
  private readonly listeners: (() => void)[] = []

  constructor(@InjectModel(PublishingSchedule.name) private readonly model: Model<PublishingSchedule>) {}

  async onModuleInit() {
    await this.model.init() // make sure unique indexes exist before the first write
  }

  register(target: PublishingTarget): void {
    this.targets.set(target.type, target)
  }

  /** Lets members schedule their own records of this type. */
  registerOwner(type: PublishingType, check: OwnerCheck): void {
    this.owners.set(type, check)
  }

  /** Told when a job may have become due sooner, so the worker need not wait for its next look. */
  onChange(listener: () => void): void {
    this.listeners.push(listener)
  }

  target(type: PublishingType): PublishingTarget {
    const target = this.targets.get(type)
    if (!target) throw new BadRequestException('Unknown type of record')
    return target
  }

  async create(
    actor: PublishingActor,
    dto: CreatePublishingScheduleDto
  ): Promise<PublishingScheduleDocument> {
    await this.authorize(actor, dto.type, dto.targetId)
    this.checkFuture(dto.runAt)
    const title = await this.target(dto.type).title(dto.targetId)
    const createdBy = 'office' in actor ? actor.office.id : actor.memberUserId
    const job = await rejectDuplicate(
      this.model.create({ ...dto, title, nextAttemptAt: dto.runAt, createdBy }),
      ALREADY_SCHEDULED
    )
    this.changed()
    return job
  }

  async reschedule(
    actor: PublishingActor,
    id: string,
    dto: UpdatePublishingScheduleDto
  ): Promise<PublishingScheduleDocument> {
    this.checkFuture(dto.runAt)
    await this.findFor(actor, id)
    const job = await this.model
      .findOneAndUpdate(
        { _id: id, status: PublishingStatus.Pending },
        { runAt: dto.runAt, nextAttemptAt: dto.runAt },
        { new: true }
      )
      .exec()
    if (!job) throw new ConflictException('Only a waiting schedule can be changed')
    this.changed()
    return job
  }

  /** A waiting job is cancelled; a failed one is cleared from the record. */
  async cancel(actor: PublishingActor, id: string): Promise<void> {
    await this.findFor(actor, id)
    const job = await this.model
      .findOneAndUpdate(
        { _id: id, status: { $in: [PublishingStatus.Pending, PublishingStatus.Failed] } },
        { status: PublishingStatus.Cancelled, finishedAt: new Date(), $unset: { lockedUntil: 1 } }
      )
      .exec()
    if (!job) throw new ConflictException('Only a waiting or failed schedule can be cancelled')
  }

  /** Sends a failed job to the worker again, now, with a fresh count of attempts. */
  async retry(actor: PublishingActor, id: string): Promise<PublishingScheduleDocument> {
    await this.findFor(actor, id)
    const job = await rejectDuplicate(
      this.model
        .findOneAndUpdate(
          { _id: id, status: PublishingStatus.Failed },
          {
            status: PublishingStatus.Pending,
            attempts: 0,
            nextAttemptAt: new Date(),
            $unset: { lastError: 1 }
          },
          { new: true }
        )
        .exec(),
      ALREADY_SCHEDULED
    )
    if (!job) throw new ConflictException('Only a failed schedule can be retried')
    this.changed()
    return job
  }

  findPage(
    user: AuthUser,
    query: PublishingScheduleQueryDto
  ): Promise<Paginated<PublishingScheduleDocument>> {
    const allowed = this.allowedTypes(user)
    const types = query.type ? allowed.filter((type) => type === query.type) : allowed
    const { targetId, status } = query
    return paginate(this.model, query, {
      filter: { type: { $in: types }, ...(targetId && { targetId }), ...(status && { status }) },
      searchFields: ['title'],
      sort: { runAt: -1 }
    })
  }

  async findFor(actor: PublishingActor, id: string): Promise<PublishingScheduleDocument> {
    const job = await this.model.findById(id).exec()
    if (!job) throw new NotFoundException('Schedule not found')
    await this.authorize(actor, job.type, job.targetId)
    return job
  }

  /**
   * The waiting or failed job of each record, with one query for all of them, for a list to show
   * beside each record. A waiting job wins over a failed one.
   */
  async readSchedules(type: PublishingType, ids: string[]): Promise<(id: string) => RecordSchedule | null> {
    const found = ids.length
      ? await this.model
          .find({
            type,
            targetId: { $in: ids },
            status: { $in: [PublishingStatus.Pending, PublishingStatus.Processing, PublishingStatus.Failed] }
          })
          .sort({ createdAt: 1 })
          .exec()
      : []
    const byRecord = new Map<string, RecordSchedule>()
    for (const job of found) {
      const kept = byRecord.get(job.targetId)
      if (kept && kept.status !== PublishingStatus.Failed && job.status === PublishingStatus.Failed) continue
      byRecord.set(job.targetId, {
        id: job.id as string,
        runAt: job.runAt.toISOString(),
        status: job.status,
        lastError: job.lastError ?? ''
      })
    }
    return (id) => byRecord.get(id) ?? null
  }

  /** For a record that was deleted, or published by hand: what was planned is no longer needed. */
  async discard(type: PublishingType, targetId: string): Promise<void> {
    await this.model
      .updateMany(
        { type, targetId, status: { $in: [PublishingStatus.Pending, PublishingStatus.Failed] } },
        { status: PublishingStatus.Cancelled, finishedAt: new Date() }
      )
      .exec()
  }

  private changed(): void {
    for (const listener of this.listeners) listener()
  }

  private async authorize(actor: PublishingActor, type: PublishingType, targetId: string): Promise<void> {
    const target = this.target(type)
    if ('office' in actor) {
      if (!hasPermissions(actor.office, [target.permission])) {
        throw new ForbiddenException('You do not have permission to do this')
      }
      return
    }
    const check = this.owners.get(type)
    if (!check) throw new ForbiddenException('You do not have permission to do this')
    await check(actor.memberUserId, targetId)
  }

  private allowedTypes(user: AuthUser): PublishingType[] {
    const types = [...this.targets.values()]
      .filter((target) => hasPermissions(user, [target.permission]))
      .map((target) => target.type)
    if (!types.length) throw new ForbiddenException('You do not have permission to do this')
    return types
  }

  private checkFuture(runAt: Date): void {
    if (runAt.getTime() <= Date.now()) throw new BadRequestException('The time must be in the future')
  }
}

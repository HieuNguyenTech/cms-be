import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  OnModuleInit
} from '@nestjs/common'
import { InjectModel } from '@nestjs/mongoose'
import { FilterQuery, Model } from 'mongoose'
import { hasPermissions } from '@app/common/auth/access-policy'
import type { AuthUser } from '@app/common/auth/auth-user'
import { rejectDuplicate } from '@app/common/database/duplicate-key'
import { paginate } from '@app/common/pagination/paginate'
import { Paginated } from '@app/common/pagination/pagination'
import { CacheService } from '@app/core/cache/cache.service'
import { UserService } from '../../user/services/user.service'
import { ApprovalDecision, ApprovalSource, ApprovalStatus, ApprovalType } from '../approval.types'
import { ApprovalQueryDto, OwnApprovalQueryDto } from '../dto/approval.dto'
import { Approval, ApprovalDocument } from '../schemas/approval.schema'
import { ApprovalEvents } from './approval-events'

const ALREADY_WAITING = 'This request is already waiting for approval'
const ALREADY_DECIDED = 'This request is no longer waiting'

@Injectable()
export class ApprovalService implements OnModuleInit {
  private readonly sources = new Map<ApprovalType, ApprovalSource>()

  constructor(
    @InjectModel(Approval.name) private readonly approvalModel: Model<Approval>,
    private readonly userService: UserService,
    private readonly cache: CacheService,
    private readonly events: ApprovalEvents
  ) {}

  async onModuleInit() {
    await this.approvalModel.init() // make sure unique indexes exist before the first write
  }

  register(source: ApprovalSource): void {
    this.sources.set(source.type, source)
  }

  /** The types this user may see and decide. */
  typesFor(user: AuthUser): ApprovalType[] {
    return [...this.sources.values()]
      .filter((source) => hasPermissions(user, [source.permission]))
      .map((source) => source.type)
  }

  /**
   * Changes to one record and to its requests run one at a time, so a record cannot change
   * between the check that it may and the save.
   */
  locked<T>(type: ApprovalType, key: string, task: () => Promise<T>): Promise<T> {
    return this.cache.withLock(`approval:${type}:${key}`, task)
  }

  async isWaiting(type: ApprovalType, key: string): Promise<boolean> {
    return Boolean(await this.approvalModel.exists({ type, key, status: ApprovalStatus.Pending }))
  }

  async submit(
    userId: string,
    type: ApprovalType,
    targetId: string,
    note?: string
  ): Promise<ApprovalDocument> {
    const source = this.source(type)
    const { key } = await source.prepare(userId, targetId)
    return this.locked(type, key, async () => {
      if (await this.isWaiting(type, key)) throw new ConflictException(ALREADY_WAITING)
      // Read under the lock: the record may have changed while waiting for it.
      const subject = await source.prepare(userId, targetId)
      const approval = await rejectDuplicate(
        this.approvalModel.create({ ...subject, type, userId, note }),
        ALREADY_WAITING
      )
      try {
        await source.submitted?.(subject)
      } catch (error) {
        await approval.deleteOne()
        throw error
      }
      this.events.publish('approval:created', approval)
      return approval
    })
  }

  async decide(
    user: AuthUser,
    id: string,
    status: ApprovalDecision,
    reason?: string
  ): Promise<ApprovalDocument> {
    const found = await this.findFor(user, id)
    const rejected = status === ApprovalStatus.Rejected
    if (rejected && !reason) throw new BadRequestException('A reason is required to reject')
    return this.locked(found.type, found.key, async () => {
      const approval = await this.findPending(id)
      const source = this.source(approval.type)
      const ref = this.refOf(approval)
      if (rejected) await source.reject(ref, reason!, user.id)
      else await source.approve(ref, user.id)
      return this.close(approval, status, user.id, rejected ? reason : undefined)
    })
  }

  /** The member takes back a request that was not decided yet. */
  async withdraw(userId: string, id: string, note?: string): Promise<void> {
    const found = await this.approvalModel.findOne({ _id: id, userId }).exec()
    if (!found) throw new NotFoundException('Request not found')
    await this.locked(found.type, found.key, async () => {
      const approval = await this.findPending(id)
      await this.source(approval.type).withdrawn?.(this.refOf(approval))
      approval.status = ApprovalStatus.Cancelled
      approval.withdrawNote = note
      await approval.save()
      this.events.publish('approval:removed', approval)
    })
  }

  /** For a record the office decided on its own page: closes the request that waits for it. */
  async settle(
    type: ApprovalType,
    targetId: string,
    status: ApprovalDecision,
    reviewerId?: string,
    reason?: string
  ): Promise<void> {
    const waiting = await this.approvalModel.find({ type, targetId, status: ApprovalStatus.Pending }).exec()
    for (const approval of waiting) await this.close(approval, status, reviewerId, reason)
  }

  /** For a record that was deleted. */
  discard(type: ApprovalType, targetId: string): Promise<void> {
    return this.cancel({ type, targetId })
  }

  /** For a member who was deleted: nothing of theirs is kept. */
  async removeOfMember(memberId: string): Promise<void> {
    await this.cancel({ memberId })
    await this.approvalModel.deleteMany({ memberId }).exec()
  }

  /** The last request made for each of the records, by their id. */
  async latestOf(type: ApprovalType, targetIds: string[]): Promise<Map<string, ApprovalDocument>> {
    if (!targetIds.length) return new Map()
    const found = await this.approvalModel
      .find({ type, targetId: { $in: targetIds } })
      .sort({ createdAt: 1 })
      .exec()
    // Oldest first: a later one replaces an earlier one.
    return new Map(found.map((approval) => [approval.targetId, approval]))
  }

  /** For the office: only the types this user may decide. */
  findPage(user: AuthUser, query: ApprovalQueryDto): Promise<Paginated<ApprovalDocument>> {
    const allowed = this.allowed(user)
    const types = query.type ? allowed.filter((type) => type === query.type) : allowed
    return paginate(this.approvalModel, query, {
      filter: { type: { $in: types }, status: query.status ?? ApprovalStatus.Pending },
      searchFields: ['title', 'memberName'],
      sort: { createdAt: -1 }
    })
  }

  /** How many wait, for each type this user may decide. */
  async summary(user: AuthUser): Promise<Partial<Record<ApprovalType, number>>> {
    const types = this.allowed(user)
    const counts = await Promise.all(
      types.map((type) => this.approvalModel.countDocuments({ type, status: ApprovalStatus.Pending }))
    )
    return Object.fromEntries(types.map((type, index) => [type, counts[index]]))
  }

  async findFor(user: AuthUser, id: string): Promise<ApprovalDocument> {
    const approval = await this.approvalModel.findById(id).exec()
    if (!approval) throw new NotFoundException('Request not found')
    if (!this.typesFor(user).includes(approval.type)) {
      throw new ForbiddenException('You do not have permission to do this')
    }
    return approval
  }

  /**
   * A request with what it asks to approve, and every request made for the same record. The
   * record is `null` once it was deleted.
   */
  async review(user: AuthUser, id: string) {
    const found = await this.detail(await this.findFor(user, id))
    const reviewers = await this.namesOf(found.history.flatMap((item) => item.reviewedBy ?? []))
    return { ...found, reviewers }
  }

  private async detail(approval: ApprovalDocument, filter: FilterQuery<Approval> = {}) {
    const { type, key, targetId } = approval
    const record = await this.source(type)
      .record(this.refOf(approval))
      .catch((error: unknown) => {
        if (error instanceof NotFoundException) return null
        throw error
      })
    const history = await this.approvalModel
      .find({ ...filter, type, key, targetId })
      .sort({ createdAt: -1 })
      .exec()
    return { approval, record, history }
  }

  private async namesOf(userIds: string[]): Promise<Map<string, string>> {
    const names = new Map<string, string>()
    for (const userId of new Set(userIds)) {
      // An account that was deleted since keeps no name.
      const user = await this.userService.findById(userId).catch(() => null)
      if (user) names.set(userId, user.name)
    }
    return names
  }

  findOwnPage(userId: string, query: OwnApprovalQueryDto): Promise<Paginated<ApprovalDocument>> {
    const { type, status } = query
    return paginate(this.approvalModel, query, {
      filter: { userId, ...(type && { type }), ...(status && { status }) },
      searchFields: ['title'],
      sort: { createdAt: -1 }
    })
  }

  /** How many requests of the member wait, for each type. */
  async ownSummary(userId: string): Promise<Partial<Record<ApprovalType, number>>> {
    const types = Object.values(ApprovalType)
    const counts = await Promise.all(
      types.map((type) => this.approvalModel.countDocuments({ userId, type, status: ApprovalStatus.Pending }))
    )
    return Object.fromEntries(types.map((type, index) => [type, counts[index]]))
  }

  /** Like `review`, for the member who sent the request. Who decided it is not told. */
  async ownReview(userId: string, id: string) {
    const approval = await this.approvalModel.findOne({ _id: id, userId }).exec()
    if (!approval) throw new NotFoundException('Request not found')
    return this.detail(approval, { userId })
  }

  private allowed(user: AuthUser): ApprovalType[] {
    const types = this.typesFor(user)
    if (!types.length) throw new ForbiddenException('You do not have permission to do this')
    return types
  }

  private source(type: ApprovalType): ApprovalSource {
    const source = this.sources.get(type)
    if (!source) throw new BadRequestException('Unknown type of request')
    return source
  }

  private refOf({ targetId, memberId, revision }: ApprovalDocument) {
    return { targetId, memberId: memberId.toString(), revision }
  }

  private async findPending(id: string): Promise<ApprovalDocument> {
    const approval = await this.approvalModel.findById(id).exec()
    if (!approval) throw new NotFoundException('Request not found')
    if (approval.status !== ApprovalStatus.Pending) throw new ConflictException(ALREADY_DECIDED)
    return approval
  }

  private async close(
    approval: ApprovalDocument,
    status: ApprovalStatus,
    reviewerId?: string,
    reason?: string
  ): Promise<ApprovalDocument> {
    approval.set({ status, reason, reviewedBy: reviewerId, reviewedAt: new Date() })
    await approval.save()
    this.events.publish('approval:updated', approval)
    return approval
  }

  private async cancel(filter: FilterQuery<Approval>): Promise<void> {
    const waiting = await this.approvalModel.find({ ...filter, status: ApprovalStatus.Pending }).exec()
    for (const approval of waiting) {
      approval.status = ApprovalStatus.Cancelled
      await approval.save()
      this.events.publish('approval:removed', approval)
    }
  }
}

import { ConflictException, NotFoundException } from '@nestjs/common'
import { HydratedDocument, Model, Types } from 'mongoose'
import { paginate } from '@app/common/pagination/paginate'
import { ListQueryDto, Paginated } from '@app/common/pagination/pagination'
import { MemberService } from '../member/services/member.service'
import { ApprovalRef, ApprovalSource, ApprovalSubject, ApprovalType } from './approval.types'
import { ApprovalService } from './services/approval.service'

export interface OwnedOptions<T> {
  type: ApprovalType
  permission: string
  name: string
  title(record: HydratedDocument<T>): string
  isApproved(record: HydratedDocument<T>): boolean
  /** Records the decision only: showing the record is up to its owner. */
  approve(record: HydratedDocument<T>, reviewerId: string): void
  show(record: HydratedDocument<T>, isPublished: boolean): void
  reject?(record: HydratedDocument<T>, reason: string, reviewerId: string): void
  submitted?(record: HydratedDocument<T>): void
  withdrawn?(record: HydratedDocument<T>): void
  /** Deletes a record with everything that belongs to it. */
  remove(id: string): Promise<void>
  /** The record as the reviewer reads it. */
  view(record: HydratedDocument<T>): object | Promise<object>
}

/**
 * The records that members write themselves: found by the account, locked while they wait, and
 * closed to their owner once approved.
 */
export class OwnedContent<T> implements ApprovalSource {
  readonly type: ApprovalType
  readonly permission: string

  constructor(
    private readonly model: Model<T>,
    private readonly members: MemberService,
    private readonly approvals: ApprovalService,
    private readonly options: OwnedOptions<T>
  ) {
    this.type = options.type
    this.permission = options.permission
    approvals.register(this)
    members.registerDeletion((memberId) => this.removeOfMember(memberId))
  }

  async memberId(userId: string): Promise<Types.ObjectId> {
    return (await this.members.findOwn(userId))._id
  }

  /** One page of the member's own records, newest change first. */
  async findPage(
    userId: string,
    query: ListQueryDto,
    searchFields: readonly string[]
  ): Promise<Paginated<HydratedDocument<T>>> {
    const filter = { memberId: await this.memberId(userId) } as object
    return paginate(this.model, query, { filter, searchFields, sort: { updatedAt: -1 } })
  }

  async findOne(userId: string, id: string): Promise<HydratedDocument<T>> {
    const filter = { _id: id, memberId: await this.memberId(userId) } as object
    const record = (await this.model.findOne(filter).exec()) as HydratedDocument<T> | null
    if (!record) throw new NotFoundException(`${this.options.name} not found`)
    return record
  }

  /** Runs a change by the owner, which an approved or waiting record does not take. */
  async change<R>(userId: string, id: string, task: () => Promise<R>): Promise<R> {
    await this.findOne(userId, id)
    return this.approvals.locked(this.type, id, async () => {
      const record = await this.notApproved(userId, id)
      if (await this.approvals.isWaiting(this.type, record.id as string)) {
        throw new ConflictException('Withdraw the request before making changes')
      }
      return task()
    })
  }

  /** An approved record takes no change of content, but its owner may show or hide it. */
  async setVisibility(userId: string, id: string, isPublished: boolean): Promise<HydratedDocument<T>> {
    await this.findOne(userId, id)
    return this.approvals.locked(this.type, id, async () => {
      const record = await this.findOne(userId, id)
      if (!this.options.isApproved(record)) {
        throw new ConflictException(`Only an approved ${this.options.name.toLowerCase()} can be shown`)
      }
      this.options.show(record, isPublished)
      await record.save()
      return record
    })
  }

  /** Only an approved record of the member may be scheduled to be shown or hidden. */
  async checkApproved(userId: string, id: string): Promise<void> {
    const record = await this.findOne(userId, id)
    if (!this.options.isApproved(record)) {
      throw new ConflictException(`Only an approved ${this.options.name.toLowerCase()} can be scheduled`)
    }
  }

  delete(userId: string, id: string): Promise<void> {
    return this.change(userId, id, () => this.options.remove(id))
  }

  async prepare(userId: string, targetId: string): Promise<ApprovalSubject> {
    const member = await this.members.findOwn(userId)
    const record = await this.notApproved(userId, targetId)
    return {
      targetId,
      key: targetId,
      memberId: member.id as string,
      memberName: member.name,
      title: this.options.title(record)
    }
  }

  submitted({ targetId }: ApprovalRef) {
    return this.apply(targetId, this.options.submitted)
  }

  approve({ targetId }: ApprovalRef, reviewerId: string) {
    return this.apply(targetId, (record) => this.options.approve(record, reviewerId))
  }

  reject({ targetId }: ApprovalRef, reason: string, reviewerId: string) {
    const { reject } = this.options
    return this.apply(targetId, reject && ((record) => reject(record, reason, reviewerId)))
  }

  withdrawn({ targetId }: ApprovalRef) {
    return this.apply(targetId, this.options.withdrawn)
  }

  async record({ targetId }: ApprovalRef): Promise<object> {
    const record = (await this.model.findById(targetId).exec()) as HydratedDocument<T> | null
    if (!record) throw new NotFoundException(`${this.options.name} not found`)
    return this.options.view(record)
  }

  private async notApproved(userId: string, id: string): Promise<HydratedDocument<T>> {
    const record = await this.findOne(userId, id)
    if (this.options.isApproved(record)) {
      throw new ConflictException(`${this.options.name} is approved and can no longer be changed`)
    }
    return record
  }

  private async apply(id: string, change?: (record: HydratedDocument<T>) => void): Promise<void> {
    if (!change) return
    const record = (await this.model.findById(id).exec()) as HydratedDocument<T> | null
    if (!record) throw new NotFoundException(`${this.options.name} not found`)
    change(record)
    await record.save()
  }

  /** Approved records are part of the website and stay, without an owner; the rest goes. */
  private async removeOfMember(memberId: string): Promise<void> {
    const filter = { memberId } as object
    const records = (await this.model.find(filter).exec()) as HydratedDocument<T>[]
    for (const record of records) {
      if (!this.options.isApproved(record)) await this.options.remove(record.id as string)
    }
    await this.model.updateMany(filter, { $unset: { memberId: 1 } } as object, { timestamps: false })
  }
}

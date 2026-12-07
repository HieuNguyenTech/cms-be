import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
  OnApplicationBootstrap,
  OnModuleInit
} from '@nestjs/common'
import { InjectModel } from '@nestjs/mongoose'
import { Model, Types } from 'mongoose'
import { rejectDuplicate } from '@app/common/database/duplicate-key'
import { paginate } from '@app/common/pagination/paginate'
import { ListQueryDto, Paginated } from '@app/common/pagination/pagination'
import { CacheService } from '@app/core/cache/cache.service'
import { BranchOfficerDto, BranchQueryDto, CreateBranchDto, UpdateBranchDto } from '../dto/branch.dto'
import {
  Branch,
  BRANCH_NAME_COLLATION,
  BranchDocument,
  BranchOfficer,
  toBranchName
} from '../schemas/branch.schema'
import { Member, MemberDocument, MemberStatus } from '../schemas/member.schema'

const DUPLICATE_NAME = 'A branch with this name already exists'
const MEMBER_SEARCH_FIELDS = [
  'name',
  'representative',
  'profile.representatives.name',
  'email',
  'phone'
] as const

export type CountedBranch = { branch: BranchDocument; memberCount: number }

const toOfficer = ({ memberId, name, phone, email }: BranchOfficerDto): BranchOfficer => ({
  memberId: memberId ? new Types.ObjectId(memberId) : undefined,
  name,
  phone: phone ?? undefined,
  email: email ?? undefined
})

/** The fields to store. Offices that the request leaves out stay out, so they are not erased. */
function toChanges<T extends UpdateBranchDto>({ leader, deputies, ...fields }: T) {
  return {
    ...fields,
    ...(leader !== undefined && { leader: leader && toOfficer(leader) }),
    ...(deputies && { deputies: deputies.map(toOfficer) })
  }
}

/** The members among the holders of offices. */
const officerIds = (officers: (BranchOfficer | null | undefined)[]) =>
  officers.flatMap((officer) => (officer?.memberId ? [officer.memberId.toString()] : []))

/**
 * Members refer to their branches by name, so every change to branches and to who is in them runs
 * under one lock: a rename can then never leave a member behind with the old name.
 */
@Injectable()
export class BranchService implements OnModuleInit, OnApplicationBootstrap {
  constructor(
    @InjectModel(Branch.name) private readonly branchModel: Model<Branch>,
    @InjectModel(Member.name) private readonly memberModel: Model<Member>,
    private readonly cache: CacheService
  ) {}

  async onModuleInit() {
    await this.branchModel.init() // make sure unique indexes exist before the first write
  }

  /** Creates the branches that members were given as free text, before branches were records. */
  async onApplicationBootstrap() {
    await this.locked(async () => {
      const single: string[] = await this.memberModel.distinct('branch', { branch: { $nin: [null, ''] } })
      for (const value of single) {
        await this.memberModel.updateMany(
          { branch: value },
          { $addToSet: { branches: value }, $unset: { branch: 1 } }
        )
      }
      // Through the index, members without a branch show up as `null`.
      const stored: (string | null)[] = await this.memberModel.distinct('branches')
      for (const value of stored) {
        const name = value && toBranchName(value)
        if (!value || !name) continue
        const branch = (await this.findByName(name)) ?? (await this.branchModel.create({ name }))
        // Spellings that differ only in case or spacing become one.
        if (branch.name !== value) {
          await this.memberModel.updateMany({ branches: value }, { $addToSet: { branches: branch.name } })
          await this.memberModel.updateMany({ branches: value }, { $pull: { branches: value } })
        }
      }
    })
  }

  /** All of them, by name. There are few enough to need no pages. */
  async findAll(): Promise<CountedBranch[]> {
    const branches = await this.branchModel
      .find()
      .collation(BRANCH_NAME_COLLATION)
      .sort({ name: 1, _id: 1 })
      .exec()
    return this.count(branches)
  }

  /** One page of the dashboard table, by name, with the member count of each branch. */
  async search({ status, ...query }: BranchQueryDto): Promise<Paginated<CountedBranch>> {
    const page = await paginate(this.branchModel, query, {
      filter: status ? { status } : {},
      searchFields: ['name', 'scope', 'leader.name', 'deputies.name'],
      sort: { name: 1 },
      collation: BRANCH_NAME_COLLATION
    })
    return new Paginated(await this.count(page.items), page.total, page.page, page.limit)
  }

  async findCounted(id: string): Promise<CountedBranch> {
    return (await this.count([await this.findById(id)]))[0]
  }

  create(dto: CreateBranchDto): Promise<CountedBranch> {
    return this.locked(async () => {
      const values = toChanges(dto)
      await this.checkOfficers([values.leader, ...(values.deputies ?? [])])
      const branch = await rejectDuplicate(this.branchModel.create(values), DUPLICATE_NAME)
      return { branch, memberCount: 0 }
    })
  }

  /** A new name is carried over to the members of the branch. */
  update(id: string, dto: UpdateBranchDto): Promise<CountedBranch> {
    return this.locked(async () => {
      const branch = await this.findById(id)
      const previous = branch.name
      const current = officerIds([branch.leader, ...branch.deputies])
      const changes = toChanges(dto)
      const leader = changes.leader === undefined ? branch.leader : changes.leader
      await this.checkOfficers([leader, ...(changes.deputies ?? branch.deputies)], current)
      branch.set(changes)
      await rejectDuplicate(branch.save(), DUPLICATE_NAME)
      if (branch.name !== previous) {
        await this.memberModel.updateMany({ branches: previous }, { $set: { 'branches.$': branch.name } })
      }
      return (await this.count([branch]))[0]
    })
  }

  delete(id: string): Promise<void> {
    return this.locked(async () => {
      const branch = await this.findById(id)
      if (await this.memberModel.exists({ branches: branch.name, status: MemberStatus.Approved })) {
        throw new ConflictException('This branch still has members')
      }
      // Records that are no longer members must not bring the branch back.
      await this.memberModel.updateMany({ branches: branch.name }, { $pull: { branches: branch.name } })
      await branch.deleteOne()
    })
  }

  /**
   * A deleted member no longer holds any office. It takes no lock: the caller holds the lock of the
   * member, which a branch change may be waiting for.
   */
  async removeOfficer(memberId: string): Promise<void> {
    const options = { timestamps: false }
    await this.branchModel.updateMany({ 'leader.memberId': memberId }, { $unset: { leader: 1 } }, options)
    await this.branchModel.updateMany(
      { 'deputies.memberId': memberId },
      { $pull: { deputies: { memberId } } },
      options
    )
  }

  async findMembers(id: string, query: ListQueryDto): Promise<Paginated<MemberDocument>> {
    const { name } = await this.findById(id)
    return paginate(this.memberModel, query, {
      filter: { status: MemberStatus.Approved, branches: name },
      searchFields: MEMBER_SEARCH_FIELDS,
      sort: { name: 1 }
    })
  }

  /** The members who can be added: those who are not in this branch yet. */
  async findCandidates(id: string, query: ListQueryDto): Promise<Paginated<MemberDocument>> {
    const { name } = await this.findById(id)
    return paginate(this.memberModel, query, {
      filter: { status: MemberStatus.Approved, branches: { $ne: name } },
      searchFields: MEMBER_SEARCH_FIELDS,
      sort: { name: 1 }
    })
  }

  /** All of `memberIds` or none: each must be a member. */
  addMembers(id: string, memberIds: string[]): Promise<CountedBranch> {
    return this.locked(async () => {
      const branch = await this.findById(id)
      const filter = { _id: { $in: memberIds }, status: MemberStatus.Approved }
      if ((await this.memberModel.countDocuments(filter)) !== memberIds.length) {
        throw new BadRequestException('Only approved members can join a branch')
      }
      await this.memberModel.updateMany(filter, { $addToSet: { branches: branch.name } })
      return (await this.count([branch]))[0]
    })
  }

  removeMember(id: string, memberId: string): Promise<void> {
    return this.locked(async () => {
      const { name } = await this.findById(id)
      const { matchedCount } = await this.memberModel.updateOne(
        { _id: memberId, branches: name },
        { $pull: { branches: name } }
      )
      if (!matchedCount) throw new NotFoundException('This member is not in the branch')
    })
  }

  /** A member leaves one of their branches, and with it any office they hold there. */
  leave(id: string, memberId: string): Promise<void> {
    return this.locked(async () => {
      const branch = await this.findById(id)
      const { matchedCount } = await this.memberModel.updateOne(
        { _id: memberId, branches: branch.name },
        { $pull: { branches: branch.name } }
      )
      if (!matchedCount) throw new NotFoundException('You are not in this branch')
      const options = { timestamps: false }
      await this.branchModel.updateOne(
        { _id: branch._id, 'leader.memberId': memberId },
        { $unset: { leader: 1 } },
        options
      )
      await this.branchModel.updateOne({ _id: branch._id }, { $pull: { deputies: { memberId } } }, options)
    })
  }

  /**
   * Runs `task` with the stored spellings of the branches called `values`, without repeats. None of
   * them can be renamed or deleted until `task` ends.
   */
  withNames<T>(values: string[], task: (names: string[]) => Promise<T>): Promise<T> {
    return this.locked(async () => {
      const names = new Set<string>()
      for (const value of values) {
        const name = toBranchName(value)
        if (!name) continue
        const branch = await this.findByName(name)
        if (!branch) throw new BadRequestException('Branch not found')
        names.add(branch.name)
      }
      return task([...names])
    })
  }

  /**
   * A member holds one office of a branch at most, and is approved when appointed. One of `current`
   * may stay after the approval was withdrawn.
   */
  private async checkOfficers(
    officers: (BranchOfficer | null | undefined)[],
    current: string[] = []
  ): Promise<void> {
    const ids = officerIds(officers)
    if (new Set(ids).size !== ids.length) {
      throw new BadRequestException('A member can hold only one office of a branch')
    }
    const appointed = ids.filter((id) => !current.includes(id))
    if (!appointed.length) return
    const filter = { _id: { $in: appointed }, status: MemberStatus.Approved }
    if ((await this.memberModel.countDocuments(filter)) !== appointed.length) {
      throw new BadRequestException('An officer picked among the members must be an approved one')
    }
  }

  private async findById(id: string): Promise<BranchDocument> {
    const branch = await this.branchModel.findById(id).exec()
    if (!branch) throw new NotFoundException('Branch not found')
    return branch
  }

  private findByName(name: string): Promise<BranchDocument | null> {
    return this.branchModel.findOne({ name }).collation(BRANCH_NAME_COLLATION).exec()
  }

  private async count(branches: BranchDocument[]): Promise<CountedBranch[]> {
    const names = branches.map((item) => item.name)
    const totals = await this.memberModel.aggregate<{ _id: string; total: number }>([
      { $match: { status: MemberStatus.Approved, branches: { $in: names } } },
      { $unwind: '$branches' },
      { $match: { branches: { $in: names } } },
      { $group: { _id: '$branches', total: { $sum: 1 } } }
    ])
    const byName = new Map(totals.map(({ _id, total }) => [_id, total]))
    return branches.map((branch) => ({ branch, memberCount: byName.get(branch.name) ?? 0 }))
  }

  private locked<T>(task: () => Promise<T>): Promise<T> {
    return this.cache.withLock('branches', task)
  }
}

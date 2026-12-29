import {
  ConflictException,
  Injectable,
  NotFoundException,
  OnApplicationBootstrap
} from '@nestjs/common'
import { instanceToPlain } from 'class-transformer'
import { InjectModel } from '@nestjs/mongoose'
import { FilterQuery, Model } from 'mongoose'
import { Types } from 'mongoose'
import { CacheService } from '@app/core/cache/cache.service'
import { paginate } from '@app/common/pagination/paginate'
import { ListQueryDto, Paginated } from '@app/common/pagination/pagination'
import {
  CreateMemberApplicationDto,
  CreateMemberDto,
  MemberDirectoryQueryDto,
  MemberExportQueryDto,
  MemberQueryDto,
  UpdateMemberDto
} from '../dto/member.dto'
import { MemberProfileDto } from '../dto/member-profile.dto'
import { MAX_ATTACHMENTS_SIZE } from '../member.limits'
import { ApplicantType, Member, MemberAccount, MemberDocument, MemberStatus } from '../schemas/member.schema'
import { BranchService } from './branch.service'
import { MemberAccountService } from './member-account.service'
import { MemberAttachmentStorage } from './member-attachment.storage'

/** How many members of the same branch a profile lists. */
const RELATED_LIMIT = 3

const toSlug = (value: string): string =>
  value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')

async function uniqueSlug(model: Model<Member>, name: string, exceptId?: unknown): Promise<string> {
  const base = toSlug(name) || 'hoi-vien'
  const filter: FilterQuery<Member> = { slug: { $regex: `^${base}(?:-\\d+)?$` } }
  if (exceptId) filter._id = { $ne: exceptId }
  const existing = await model.find(filter, { slug: 1 }).lean().exec()
  const used = new Set(existing.map((item) => item.slug).filter(Boolean))
  if (!used.has(base)) return base
  let suffix = 2
  while (used.has(`${base}-${suffix}`)) suffix += 1
  return `${base}-${suffix}`
}

/** The digits of a phone number, matched whatever separates them. */
function phonePattern(phone: string): RegExp | undefined {
  const digits = phone.replace(/\D/g, '')
  return digits ? new RegExp(`^\\D*${digits.split('').join('\\D*')}\\D*$`) : undefined
}

@Injectable()
export class MemberService implements OnApplicationBootstrap {
  private readonly deletions: ((memberId: string) => Promise<void>)[] = []

  constructor(
    @InjectModel(Member.name) private readonly memberModel: Model<Member>,
    private readonly storage: MemberAttachmentStorage,
    private readonly accounts: MemberAccountService,
    private readonly branches: BranchService,
    private readonly cache: CacheService
  ) {}

  /** Gives the member role to the accounts opened before there was one. */
  async onApplicationBootstrap() {
    const members = await this.memberModel
      .find({ account: MemberAccount.Created, userId: { $exists: true } }, { userId: 1 })
      .exec()
    await this.accounts.grantRole(members.map((member) => member.userId!.toString()))
  }

  /** Lets modules that keep data of members remove it with them, without a circular dependency. */
  registerDeletion(deletion: (memberId: string) => Promise<void>): void {
    this.deletions.push(deletion)
  }

  /** The record of a signed-in member. */
  async findOwn(userId: string): Promise<MemberDocument> {
    const member = await this.memberModel.findOne({ userId, status: MemberStatus.Approved }).exec()
    if (!member) throw new NotFoundException('This account is not linked to a member')
    return member
  }

  async saveOwnProfile(userId: string, profile: MemberProfileDto): Promise<MemberDocument> {
    const { id } = await this.findOwn(userId)
    return this.locked(id, (member) => {
      member.set('profile', instanceToPlain(profile))
      return member.save()
    })
  }

  /** An organisation that is a member: the ones with a page on the website. */
  async findPublic(identifier: string): Promise<MemberDocument> {
    const filter = Types.ObjectId.isValid(identifier)
      ? { $or: [{ slug: identifier.toLowerCase() }, { _id: identifier }] }
      : { slug: identifier.toLowerCase() }
    const member = await this.memberModel
      .findOne({ ...filter, status: MemberStatus.Approved, applicantType: ApplicantType.Organization })
      .exec()
    if (!member) throw new NotFoundException('Member not found')
    return member
  }

  findRelated(member: MemberDocument): Promise<MemberDocument[]> {
    if (!member.branches.length) return Promise.resolve([])
    return this.memberModel
      .find({
        _id: { $ne: member._id },
        branches: { $in: member.branches },
        status: MemberStatus.Approved,
        applicantType: ApplicantType.Organization
      })
      .sort({ name: 1, _id: 1 })
      .limit(RELATED_LIMIT)
      .exec()
  }

  /** The ones among `ids` that are members. */
  findApproved(ids: string[]): Promise<MemberDocument[]> {
    return this.memberModel.find({ _id: { $in: ids }, status: MemberStatus.Approved }).exec()
  }

  /**
   * Members of both types, by name, for the CMS to pick from. `search` looks in the name of the
   * member and of the representative.
   */
  searchApproved(query: ListQueryDto): Promise<Paginated<MemberDocument>> {
    return paginate(this.memberModel, query, {
      filter: { status: MemberStatus.Approved },
      searchFields: ['name', 'representative', 'profile.representative', 'profile.representatives.name'],
      sort: { name: 1 }
    })
  }

  async findNames(ids: string[]): Promise<Map<string, string>> {
    const members = await this.memberModel.find({ _id: { $in: ids } }, { name: 1 }).exec()
    return new Map(members.map((member) => [member.id as string, member.name]))
  }

  /** Receives an application. It does not create an account. */
  async apply(dto: CreateMemberApplicationDto): Promise<MemberDocument> {
    await this.assertUnique({ email: dto.email, phone: dto.phone })
    const slug = await uniqueSlug(this.memberModel, dto.name)
    const attachments = await this.storage.save(dto.attachments, MAX_ATTACHMENTS_SIZE)
    const organization = dto.applicantType === ApplicantType.Organization
    try {
      // The fields are listed one by one: the files and the consent are not stored as sent.
      return await this.memberModel.create({
        applicantType: dto.applicantType,
        name: dto.name,
        slug,
        taxCode: organization ? dto.taxCode : undefined,
        position: dto.position,
        email: dto.email,
        phone: dto.phone,
        province: dto.province,
        field: dto.field,
        introduction: dto.introduction,
        attachments
      })
    } catch (error) {
      await this.storage.remove(attachments)
      throw error
    }
  }

  /** A member added by the office: approved at once, with the account opened like on approval. */
  async create(dto: CreateMemberDto, { invite = true }: { invite?: boolean } = {}): Promise<MemberDocument> {
    const email = dto.email.toLowerCase()
    // One at a time per email, so that sending the form twice does not add two members.
    const { id } = await this.cache.withLock(`member-email:${email}`, async () => {
      await this.assertUnique({ email, phone: dto.phone })
      const organization = dto.applicantType === ApplicantType.Organization
      const slug = await uniqueSlug(this.memberModel, dto.name)
      return this.memberModel.create({
        ...dto,
        slug,
        taxCode: organization ? dto.taxCode : undefined,
        status: MemberStatus.Approved,
        approvedAt: new Date()
      })
    })
    return this.locked(id, async (member) => {
      await this.accounts.open(member, { invite })
      return member.save()
    })
  }

  /** Adds each member like `create`, one after another; a row that fails does not stop the others. */
  async importMany(
    dtos: CreateMemberDto[],
    invite = true
  ): Promise<{ created: number; failed: { row: number; email: string; message: string }[] }> {
    const failed: { row: number; email: string; message: string }[] = []
    let created = 0
    for (const [index, dto] of dtos.entries()) {
      try {
        await this.create(dto, { invite })
        created++
      } catch (error) {
        failed.push({
          row: index + 1,
          email: dto.email,
          message: error instanceof Error ? error.message : String(error)
        })
      }
    }
    return { created, failed }
  }

  /** Every member with one of the statuses, newest first, for a spreadsheet. */
  findForExport(query: MemberExportQueryDto): Promise<MemberDocument[]> {
    const filter: FilterQuery<Member> = {}
    if (query.status) filter.status = { $in: query.status }
    return this.memberModel.find(filter).sort({ createdAt: -1 }).limit(10_000).exec()
  }

  /** Newest first, for the office. */
  findPage(query: MemberQueryDto): Promise<Paginated<MemberDocument>> {
    const { status, applicantType } = query
    const filter: FilterQuery<Member> = {}
    if (status) filter.status = { $in: status }
    if (applicantType) filter.applicantType = applicantType
    return paginate(this.memberModel, query, {
      filter,
      searchFields: ['name', 'representative', 'profile.representatives.name', 'email', 'phone', 'taxCode'],
      sort: { createdAt: -1 }
    })
  }

  /** The organisations that are members, by name. Individuals are not listed publicly. */
  directory(query: MemberDirectoryQueryDto): Promise<Paginated<MemberDocument>> {
    return paginate(this.memberModel, query, {
      filter: {
        status: MemberStatus.Approved,
        applicantType: ApplicantType.Organization,
        ...(query.branch && { branches: query.branch })
      },
      // Public: only fields the directory shows. The tax code and private contacts stay unsearchable.
      searchFields: ['name', 'province'],
      sort: { name: 1 }
    })
  }

  async findById(id: string): Promise<MemberDocument> {
    const member = await this.memberModel.findById(id).exec()
    if (!member) throw new NotFoundException('Member not found')
    return member
  }

  /** Each of `branches` must be the name of an existing one; the list replaces the saved one. */
  update(id: string, dto: UpdateMemberDto): Promise<MemberDocument> {
    if (dto.branches === undefined) return this.save(id, dto)
    return this.branches.withNames(dto.branches, (branches) => this.save(id, { ...dto, branches }))
  }

  /** Approving opens the account of the member; withdrawing the approval closes it. */
  private save(id: string, dto: UpdateMemberDto): Promise<MemberDocument> {
    return this.locked(id, async (member) => {
      const email = dto.email?.toLowerCase()
      if (email && email !== member.email) {
        await this.assertUnique({ email }, member._id)
        await this.accounts.changeEmail(member, email)
      }
      if (dto.slug && dto.slug !== member.slug) {
        const duplicate = await this.memberModel.exists({ slug: dto.slug, _id: { $ne: member._id } })
        if (duplicate) throw new ConflictException('A member with this slug already exists')
      }
      if (dto.phone && dto.phone !== member.phone) await this.assertUnique({ phone: dto.phone }, member._id)
      // A refused application taken up again must not share them with one sent since.
      if (member.status === MemberStatus.Rejected && dto.status && dto.status !== MemberStatus.Rejected) {
        await this.assertUnique({ email: email ?? member.email, phone: dto.phone ?? member.phone }, member._id)
      }
      const wasApproved = member.status === MemberStatus.Approved
      const wasRejected = member.status === MemberStatus.Rejected
      const { rejectionReason, ...changes } = dto
      member.set(changes)
      const isRejected = member.status === MemberStatus.Rejected
      const refused = isRejected && !wasRejected
      if (refused) member.rejectionReason = rejectionReason
      if (refused || !isRejected) member.rejectionMailStatus = undefined
      if (!isRejected) member.rejectionReason = undefined
      const isApproved = member.status === MemberStatus.Approved
      if (isApproved !== wasApproved) member.approvedAt = isApproved ? new Date() : undefined
      await member.save()

      // Approving again retries an account that could not be created.
      const retry = dto.status === MemberStatus.Approved && !member.account
      if (retry || (isApproved && !wasApproved)) await this.accounts.open(member)
      else if (wasApproved && !isApproved) await this.accounts.close(member)
      if (refused && rejectionReason) await this.accounts.notifyRejection(member, wasApproved)

      return member.save()
    })
  }

  resendInvitation(id: string): Promise<MemberDocument> {
    return this.locked(id, async (member) => {
      await this.accounts.resend(member)
      return member.save()
    })
  }

  async openAttachment(id: string, attachmentId: string) {
    const member = await this.findById(id)
    const attachment = member.attachments.find((item) => item._id.toString() === attachmentId)
    if (!attachment) throw new NotFoundException('Attachment not found')
    return { attachment, stream: await this.storage.stream(attachment) }
  }

  delete(id: string): Promise<void> {
    return this.locked(id, async (member) => {
      await this.accounts.delete(member)
      await this.branches.removeOfficer(member.id)
      for (const deletion of this.deletions) await deletion(member.id)
      await member.deleteOne()
      await this.storage.remove(member.attachments)
    })
  }

  /**
   * An email or a phone number belongs to one application or member at a time. A refused
   * application frees them, so the applicant can apply again.
   */
  private async assertUnique(
    { email, phone }: { email?: string; phone?: string },
    exceptId?: unknown
  ): Promise<void> {
    const others: FilterQuery<Member> = { status: { $ne: MemberStatus.Rejected } }
    if (exceptId) others._id = { $ne: exceptId }
    if (email && (await this.memberModel.exists({ ...others, email: email.trim().toLowerCase() }))) {
      throw new ConflictException('A member or an application with this email already exists')
    }
    const pattern = phone ? phonePattern(phone) : undefined
    if (pattern && (await this.memberModel.exists({ ...others, phone: pattern }))) {
      throw new ConflictException('A member or an application with this phone number already exists')
    }
  }

  /** Changes to one member run one at a time, so an account is never opened twice. */
  private locked<T>(id: string, task: (member: MemberDocument) => Promise<T>): Promise<T> {
    return this.cache.withLock(`member:${id}`, async () => task(await this.findById(id)))
  }
}

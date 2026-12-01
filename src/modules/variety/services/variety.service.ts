import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
  OnModuleInit
} from '@nestjs/common'
import { InjectModel } from '@nestjs/mongoose'
import { FilterQuery, Model } from 'mongoose'
import { paginate } from '@app/common/pagination/paginate'
import { ApplicantType, MemberDocument } from '../../member/schemas/member.schema'
import { MemberService } from '../../member/services/member.service'
import { ReviewVarietyDto, SaveVarietyDto, VarietyQueryDto } from '../dto/variety.dto'
import { ReviewStatus, Variety, VarietyDocument } from '../schemas/variety.schema'
import { MAX_DOCUMENT_SIZE } from '../variety.limits'
import { VarietyDocumentStorage } from './variety-document.storage'

/** The optional fields: one left out of a save is removed. */
const OPTIONAL_FIELDS = [
  'author',
  'decisionNumber',
  'issuedOn',
  'growthDuration',
  'averageYield',
  'region'
] as const

@Injectable()
export class VarietyService implements OnModuleInit {
  constructor(
    @InjectModel(Variety.name) private readonly varietyModel: Model<Variety>,
    private readonly memberService: MemberService,
    private readonly storage: VarietyDocumentStorage
  ) {}

  onModuleInit() {
    this.memberService.registerDeletion((memberId) => this.deleteOfMember(memberId))
  }

  // The owner. Every method finds the member by the account, never by a value of the request.

  async findOwnList(userId: string): Promise<VarietyDocument[]> {
    const member = await this.memberService.findOwn(userId)
    return this.varietyModel.find({ memberId: member._id }).sort({ updatedAt: -1, _id: -1 }).exec()
  }

  async findOwn(userId: string, id: string): Promise<VarietyDocument> {
    const member = await this.memberService.findOwn(userId)
    const variety = await this.varietyModel.findOne({ _id: id, memberId: member._id }).exec()
    if (!variety) throw new NotFoundException('Variety not found')
    return variety
  }

  async create(userId: string, dto: SaveVarietyDto): Promise<VarietyDocument> {
    const member = await this.findPublisher(userId)
    // `removeDocument` is not a field of the schema, so it is not stored.
    const { document: upload, ...fields } = dto
    const [document] = upload ? await this.storage.save([upload], MAX_DOCUMENT_SIZE) : []
    try {
      return await this.varietyModel.create({ ...fields, memberId: member._id, document })
    } catch (error) {
      if (document) await this.storage.remove([document])
      throw error
    }
  }

  /** A change takes the variety off the website until it is approved again. */
  async update(userId: string, id: string, dto: SaveVarietyDto): Promise<VarietyDocument> {
    const variety = await this.findOwn(userId, id)
    const previous = variety.document
    const { document: upload, removeDocument, ...fields } = dto
    const [uploaded] = upload ? await this.storage.save([upload], MAX_DOCUMENT_SIZE) : []

    variety.set(fields)
    for (const key of OPTIONAL_FIELDS) variety.set(key, dto[key])
    if (uploaded || removeDocument) variety.set('document', uploaded)
    variety.set({ status: ReviewStatus.Pending, rejectReason: undefined })
    variety.$inc('revision', 1)

    try {
      await variety.save()
    } catch (error) {
      if (uploaded) await this.storage.remove([uploaded])
      throw error
    }
    if (previous && (uploaded || removeDocument)) await this.storage.remove([previous])
    return variety
  }

  async deleteOwn(userId: string, id: string): Promise<void> {
    await this.remove(await this.findOwn(userId, id))
  }

  // The office.

  /** Last changed first, with the names of the owners on the page. */
  async findPage(query: VarietyQueryDto) {
    const filter: FilterQuery<Variety> = query.status ? { status: query.status } : {}
    const page = await paginate(this.varietyModel, query, {
      filter,
      searchFields: ['name', 'code', 'species', 'author', 'decisionNumber'],
      sort: { updatedAt: -1 }
    })
    const names = await this.memberService.findNames(page.items.map((item) => item.memberId.toString()))
    return { page, names }
  }

  async findById(id: string): Promise<VarietyDocument> {
    const variety = await this.varietyModel.findById(id).exec()
    if (!variety) throw new NotFoundException('Variety not found')
    return variety
  }

  async review(id: string, { status, revision, rejectReason }: ReviewVarietyDto): Promise<VarietyDocument> {
    const rejected = status === ReviewStatus.Rejected
    // One operation: a change by the owner at the same moment cannot slip into the approval.
    const reviewed = await this.varietyModel
      .findOneAndUpdate(
        { _id: id, revision },
        rejected && rejectReason
          ? { $set: { status, rejectReason } }
          : { $set: { status }, $unset: { rejectReason: 1 } },
        // A review is not a change of the content.
        { new: true, timestamps: false }
      )
      .exec()
    if (reviewed) return reviewed
    await this.findById(id)
    throw new ConflictException('The owner has changed this variety: read it again')
  }

  async delete(id: string): Promise<void> {
    await this.remove(await this.findById(id))
  }

  // The website.

  /** The approved varieties of an organisation that is a member. */
  async findPublic(memberId: string): Promise<VarietyDocument[]> {
    await this.memberService.findPublic(memberId)
    return this.varietyModel
      .find({ memberId, status: ReviewStatus.Approved })
      .sort({ issuedOn: -1, _id: -1 })
      .exec()
  }

  async findPublicById(id: string): Promise<VarietyDocument> {
    const variety = await this.findById(id)
    if (variety.status !== ReviewStatus.Approved) throw new NotFoundException('Variety not found')
    await this.memberService.findPublic(variety.memberId.toString())
    return variety
  }

  async openDocument({ document }: VarietyDocument) {
    if (!document) throw new NotFoundException('This variety has no file')
    return { name: document.originalName, stream: await this.storage.stream(document) }
  }

  /** Only organisations have a page on the website, where the varieties are shown. */
  private async findPublisher(userId: string): Promise<MemberDocument> {
    const member = await this.memberService.findOwn(userId)
    if (member.applicantType !== ApplicantType.Organization) {
      throw new BadRequestException('Only organisations can publish varieties')
    }
    return member
  }

  private async remove(variety: VarietyDocument): Promise<void> {
    await variety.deleteOne()
    if (variety.document) await this.storage.remove([variety.document])
  }

  private async deleteOfMember(memberId: string): Promise<void> {
    const varieties = await this.varietyModel.find({ memberId }, { document: 1 }).exec()
    await this.varietyModel.deleteMany({ memberId }).exec()
    await this.storage.remove(varieties.flatMap(({ document }) => (document ? [document] : [])))
  }
}

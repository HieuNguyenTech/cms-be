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
import { Paginated } from '@app/common/pagination/pagination'
import { ApplicantType, MemberDocument } from '../../member/schemas/member.schema'
import { MemberService } from '../../member/services/member.service'
import { ProductQueryDto, PublicProductQueryDto, ReviewProductDto, SaveProductDto } from '../dto/product.dto'
import { MAX_DOCUMENT_SIZE } from '../product.limits'
import { Product, ProductDocument, ProductStatus } from '../schemas/product.schema'
import { ProductCategoryService } from './product-category.service'
import { ProductDocumentStorage } from './product-document.storage'

const SEARCH_FIELDS = ['name', 'code', 'species', 'author', 'decisionNumber'] as const

/** The optional fields: one left out of a save is removed. */
const OPTIONAL_FIELDS = [
  'author',
  'decisionNumber',
  'issuedOn',
  'growthDuration',
  'averageYield',
  'region'
] as const

export type NamedPage = {
  page: Paginated<ProductDocument>
  owners: Map<string, string>
  categories: Map<string, string>
}

@Injectable()
export class ProductService implements OnModuleInit {
  constructor(
    @InjectModel(Product.name) private readonly productModel: Model<Product>,
    private readonly memberService: MemberService,
    private readonly categoryService: ProductCategoryService,
    private readonly storage: ProductDocumentStorage
  ) {}

  onModuleInit() {
    this.memberService.registerDeletion((memberId) => this.deleteOfMember(memberId))
  }

  // The owner. Every method finds the member by the account, never by a value of the request.

  async findOwnList(userId: string): Promise<ProductDocument[]> {
    const member = await this.memberService.findOwn(userId)
    return this.productModel.find({ memberId: member._id }).sort({ updatedAt: -1, _id: -1 }).exec()
  }

  async findOwn(userId: string, id: string): Promise<ProductDocument> {
    const member = await this.memberService.findOwn(userId)
    const product = await this.productModel.findOne({ _id: id, memberId: member._id }).exec()
    if (!product) throw new NotFoundException('Product not found')
    return product
  }

  async create(userId: string, dto: SaveProductDto): Promise<ProductDocument> {
    const member = await this.findPublisher(userId)
    await this.checkCategory(dto.categoryId)
    // `removeDocument` is not a field of the schema, so it is not stored.
    const { document: upload, ...fields } = dto
    const [document] = upload ? await this.storage.save([upload], MAX_DOCUMENT_SIZE) : []
    try {
      return await this.productModel.create({ ...fields, memberId: member._id, document })
    } catch (error) {
      if (document) await this.storage.remove([document])
      throw error
    }
  }

  /** A change makes the product a draft again: it is off the website until it is submitted and approved. */
  async update(userId: string, id: string, dto: SaveProductDto): Promise<ProductDocument> {
    const product = await this.findOwn(userId, id)
    await this.checkCategory(dto.categoryId)
    const previous = product.document
    const { document: upload, removeDocument, ...fields } = dto
    const [uploaded] = upload ? await this.storage.save([upload], MAX_DOCUMENT_SIZE) : []

    product.set(fields)
    for (const key of OPTIONAL_FIELDS) product.set(key, dto[key])
    if (uploaded || removeDocument) product.set('document', uploaded)
    product.set({ status: ProductStatus.Draft, rejectReason: undefined })
    product.$inc('revision', 1)

    try {
      await product.save()
    } catch (error) {
      if (uploaded) await this.storage.remove([uploaded])
      throw error
    }
    if (previous && (uploaded || removeDocument)) await this.storage.remove([previous])
    return product
  }

  /** Sends a draft to the office. The revision is the one that the reviewer will read. */
  async submit(userId: string, id: string): Promise<ProductDocument> {
    const product = await this.findOwn(userId, id)
    if (product.status !== ProductStatus.Draft) {
      throw new ConflictException('Only a draft can be submitted')
    }
    product.set({ status: ProductStatus.Pending })
    return product.save()
  }

  async deleteOwn(userId: string, id: string): Promise<void> {
    await this.remove(await this.findOwn(userId, id))
  }

  // The office.

  /** Last changed first, with the names of the owners and categories on the page. */
  async findPage(query: ProductQueryDto): Promise<NamedPage> {
    return this.named(
      await this.paginateBy(
        query, // Drafts are not sent yet: the office does not see them.
        query.status ? { status: query.status } : { status: { $ne: ProductStatus.Draft } }
      )
    )
  }

  async findById(id: string): Promise<ProductDocument> {
    const product = await this.productModel.findById(id).exec()
    if (!product) throw new NotFoundException('Product not found')
    return product
  }

  async review(id: string, { status, revision, rejectReason }: ReviewProductDto): Promise<ProductDocument> {
    const rejected = status === ProductStatus.Rejected
    // One operation: a change by the owner at the same moment cannot slip into the approval.
    const reviewed = await this.productModel
      .findOneAndUpdate(
        { _id: id, revision, status: { $ne: ProductStatus.Draft } },
        rejected && rejectReason
          ? { $set: { status, rejectReason } }
          : { $set: { status }, $unset: { rejectReason: 1 } },
        // A review is not a change of the content.
        { new: true, timestamps: false }
      )
      .exec()
    if (reviewed) return reviewed
    const current = await this.findById(id)
    if (current.status === ProductStatus.Draft) {
      throw new BadRequestException('This product is a draft: its owner has not submitted it')
    }
    throw new ConflictException('The owner has changed this product: read it again')
  }

  async delete(id: string): Promise<void> {
    await this.remove(await this.findById(id))
  }

  // The website.

  /** The approved products, of one organisation that is a member when `memberId` is given. */
  async findPublicPage(query: PublicProductQueryDto): Promise<NamedPage> {
    if (query.memberId) await this.memberService.findPublic(query.memberId)
    return this.named(await this.paginateBy(query, { status: ProductStatus.Approved }))
  }

  async findPublicById(
    id: string
  ): Promise<{ product: ProductDocument; ownerName?: string; categoryName?: string }> {
    const product = await this.findPublicProduct(id)
    const [owner, categories] = await Promise.all([
      this.memberService.findPublic(product.memberId.toString()),
      this.categoryService.findNames([product.categoryId.toString()])
    ])
    return { product, ownerName: owner.name, categoryName: categories.get(product.categoryId.toString()) }
  }

  /** An approved product of an organisation that is still a member. */
  async findPublicProduct(id: string): Promise<ProductDocument> {
    const product = await this.findById(id)
    if (product.status !== ProductStatus.Approved) throw new NotFoundException('Product not found')
    await this.memberService.findPublic(product.memberId.toString())
    return product
  }

  async openDocument({ document }: ProductDocument) {
    if (!document) throw new NotFoundException('This product has no file')
    return { name: document.originalName, stream: await this.storage.stream(document) }
  }

  /** Names of the owners and categories, for the responses. */
  async names(products: ProductDocument[]) {
    const [owners, categories] = await Promise.all([
      this.memberService.findNames(products.map((item) => item.memberId.toString())),
      this.categoryService.findNames(products.map((item) => item.categoryId.toString()))
    ])
    return { owners, categories }
  }

  private paginateBy(query: PublicProductQueryDto, base: FilterQuery<Product>) {
    const { categoryId, memberId, form, validity } = query
    const filter: FilterQuery<Product> = {
      ...base,
      ...(categoryId && { categoryId }),
      ...(memberId && { memberId }),
      ...(form && { form }),
      ...(validity && { validity })
    }
    return paginate(this.productModel, query, {
      filter,
      searchFields: SEARCH_FIELDS,
      sort: { updatedAt: -1 }
    })
  }

  private async named(page: Paginated<ProductDocument>): Promise<NamedPage> {
    return { page, ...(await this.names(page.items)) }
  }

  private async checkCategory(categoryId: string): Promise<void> {
    if (!(await this.categoryService.exists(categoryId))) throw new BadRequestException('Category not found')
  }

  /** Only organisations have a page on the website, where the products are shown. */
  private async findPublisher(userId: string): Promise<MemberDocument> {
    const member = await this.memberService.findOwn(userId)
    if (member.applicantType !== ApplicantType.Organization) {
      throw new BadRequestException('Only organisations can publish products')
    }
    return member
  }

  private async remove(product: ProductDocument): Promise<void> {
    await product.deleteOne()
    if (product.document) await this.storage.remove([product.document])
  }

  private async deleteOfMember(memberId: string): Promise<void> {
    const products = await this.productModel.find({ memberId }, { document: 1 }).exec()
    await this.productModel.deleteMany({ memberId }).exec()
    await this.storage.remove(products.flatMap(({ document }) => (document ? [document] : [])))
  }
}

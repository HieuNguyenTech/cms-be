import { Injectable, NotFoundException } from '@nestjs/common'
import { InjectModel } from '@nestjs/mongoose'
import { Model } from 'mongoose'
import { paginate } from '@app/common/pagination/paginate'
import { ListQueryDto, Paginated } from '@app/common/pagination/pagination'
import { MediaService } from '@app/modules/media/services/media.service'
import { CreateLegalDocumentDto, UpdateLegalDocumentDto } from '../dto/legal-document.dto'
import { LegalDocument, LegalDocumentHydrated } from '../schemas/legal-document.schema'

/** `Luật Trồng trọt` becomes `luat-trong-trot`. */
function toSlug(text: string): string {
  return (
    text
      .normalize('NFD')
      .replace(/\p{M}/gu, '')
      .replace(/đ/g, 'd')
      .replace(/Đ/g, 'D')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 80) || 'van-ban'
  )
}

const FILE_KEYS = ['pdfUrl', 'wordUrl'] as const

@Injectable()
export class LegalDocumentService {
  constructor(
    @InjectModel(LegalDocument.name) private readonly legalModel: Model<LegalDocument>,
    private readonly mediaService: MediaService
  ) {}

  findAll(): Promise<LegalDocumentHydrated[]> {
    return this.legalModel.find().sort({ createdAt: -1, _id: -1 }).exec()
  }

  /** One page of the documents whose title or number contains the text, newest first. */
  search(query: ListQueryDto): Promise<Paginated<LegalDocumentHydrated>> {
    return paginate(this.legalModel, query, { searchFields: ['title', 'number'], sort: { createdAt: -1 } })
  }

  async findById(id: string): Promise<LegalDocumentHydrated> {
    const document = await this.legalModel.findById(id).exec()
    if (!document) throw new NotFoundException('Legal document not found')
    return document
  }

  async findBySlug(slug: string): Promise<LegalDocumentHydrated> {
    const document = await this.legalModel.findOne({ slug }).exec()
    if (!document) throw new NotFoundException('Legal document not found')
    return document
  }

  /** A slug no other document has: `luat`, then `luat-2`, `luat-3`... */
  private async uniqueSlug(title: string, exceptId?: string): Promise<string> {
    const base = toSlug(title)
    for (let n = 1; ; n++) {
      const slug = n === 1 ? base : `${base}-${n}`
      const taken = await this.legalModel.exists({ slug, ...(exceptId ? { _id: { $ne: exceptId } } : {}) })
      if (!taken) return slug
    }
  }

  async create(dto: CreateLegalDocumentDto): Promise<LegalDocumentHydrated> {
    return this.legalModel.create({ ...dto, slug: await this.uniqueSlug(dto.title) })
  }

  async update(id: string, dto: UpdateLegalDocumentDto): Promise<LegalDocumentHydrated> {
    const document = await this.findById(id)
    const previous = { pdfUrl: document.pdfUrl, wordUrl: document.wordUrl }
    document.set({
      ...dto,
      // A document is never related to itself.
      ...(dto.related ? { related: dto.related.filter((item) => item !== id) } : {})
    })
    if (dto.title && dto.title !== document.title) {
      document.slug = await this.uniqueSlug(dto.title, id)
    }
    const saved = await document.save()
    for (const key of FILE_KEYS) {
      if (dto[key] !== undefined && dto[key] !== previous[key] && previous[key]) {
        await this.mediaService.removeByUrl(previous[key])
      }
    }
    return saved
  }

  async delete(id: string): Promise<void> {
    const document = await this.findById(id)
    await document.deleteOne()
    // The others no longer list it as related.
    await this.legalModel.updateMany({ related: id }, { $pull: { related: id } })
    for (const key of FILE_KEYS) {
      if (document[key]) await this.mediaService.removeByUrl(document[key])
    }
  }
}

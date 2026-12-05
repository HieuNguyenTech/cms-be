import { Injectable, NotFoundException } from '@nestjs/common'
import { InjectModel } from '@nestjs/mongoose'
import { Model } from 'mongoose'
import { paginate } from '@app/common/pagination/paginate'
import { ListQueryDto, Paginated } from '@app/common/pagination/pagination'
import { MediaService } from '@app/modules/media/services/media.service'
import { CreatePublicationDto, UpdatePublicationDto } from '../dto/publication.dto'
import { Publication, PublicationDocument } from '../schemas/publication.schema'

/** `Báo cáo 2025` becomes `bao-cao-2025`. */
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
      .slice(0, 80) || 'an-pham'
  )
}

@Injectable()
export class PublicationService {
  constructor(
    @InjectModel(Publication.name) private readonly publicationModel: Model<Publication>,
    private readonly mediaService: MediaService
  ) {}

  findAll(): Promise<PublicationDocument[]> {
    return this.publicationModel.find().sort({ order: 1, createdAt: -1, _id: 1 }).exec()
  }

  /** One page of the publications whose title or description contains the text. */
  search(query: ListQueryDto): Promise<Paginated<PublicationDocument>> {
    return paginate(this.publicationModel, query, {
      searchFields: ['title', 'description'],
      sort: { order: 1, createdAt: -1 }
    })
  }

  async findById(id: string): Promise<PublicationDocument> {
    const publication = await this.publicationModel.findById(id).exec()
    if (!publication) throw new NotFoundException('Publication not found')
    return publication
  }

  async findBySlug(slug: string): Promise<PublicationDocument> {
    const publication = await this.publicationModel.findOne({ slug }).exec()
    if (!publication) throw new NotFoundException('Publication not found')
    return publication
  }

  /** A slug no other publication has: `bao-cao`, then `bao-cao-2`, `bao-cao-3`... */
  private async uniqueSlug(title: string, exceptId?: string): Promise<string> {
    const base = toSlug(title)
    for (let n = 1; ; n++) {
      const slug = n === 1 ? base : `${base}-${n}`
      const taken = await this.publicationModel.exists({
        slug,
        ...(exceptId ? { _id: { $ne: exceptId } } : {})
      })
      if (!taken) return slug
    }
  }

  async create(dto: CreatePublicationDto): Promise<PublicationDocument> {
    return this.publicationModel.create({ ...dto, slug: await this.uniqueSlug(dto.title) })
  }

  async update(id: string, dto: UpdatePublicationDto): Promise<PublicationDocument> {
    const publication = await this.findById(id)
    const previous = { coverUrl: publication.coverUrl, pdfUrl: publication.pdfUrl }
    publication.set({
      ...dto,
      // A publication is never related to itself.
      ...(dto.related ? { related: dto.related.filter((item) => item !== id) } : {})
    })
    if (dto.title && dto.title !== publication.title) {
      publication.slug = await this.uniqueSlug(dto.title, id)
    }
    const saved = await publication.save()
    for (const key of ['coverUrl', 'pdfUrl'] as const) {
      if (dto[key] !== undefined && dto[key] !== previous[key] && previous[key]) {
        await this.mediaService.removeByUrl(previous[key])
      }
    }
    return saved
  }

  async delete(id: string): Promise<void> {
    const publication = await this.findById(id)
    await publication.deleteOne()
    // The others no longer offer it as related reading.
    await this.publicationModel.updateMany({ related: id }, { $pull: { related: id } })
    for (const url of [publication.coverUrl, publication.pdfUrl]) {
      if (url) await this.mediaService.removeByUrl(url)
    }
  }
}

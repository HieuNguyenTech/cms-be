import { Injectable, NotFoundException } from '@nestjs/common'
import { InjectModel } from '@nestjs/mongoose'
import { Model } from 'mongoose'
import { MediaService } from '@app/modules/media/services/media.service'
import { CreateLogoDto, UpdateLogoDto } from '../dto/logo.dto'
import { Logo, LogoDocument, LogoKind } from '../schemas/logo.schema'

@Injectable()
export class LogoService {
  constructor(
    @InjectModel(Logo.name) private readonly logoModel: Model<Logo>,
    private readonly mediaService: MediaService
  ) {}

  /** Logos saved before `kind` existed have none, so they count as carousel logos. */
  findAll(kind?: LogoKind): Promise<LogoDocument[]> {
    const filter = kind === 'link' ? { kind: 'link' } : kind === 'carousel' ? { kind: { $ne: 'link' } } : {}
    return this.logoModel.find(filter).sort({ order: 1, createdAt: 1, _id: 1 }).exec()
  }

  async findById(id: string): Promise<LogoDocument> {
    const logo = await this.logoModel.findById(id).exec()
    if (!logo) throw new NotFoundException('Logo not found')
    return logo
  }

  create(dto: CreateLogoDto): Promise<LogoDocument> {
    return this.logoModel.create(dto)
  }

  async update(id: string, dto: UpdateLogoDto): Promise<LogoDocument> {
    const logo = await this.findById(id)
    const previousImageUrl = logo.imageUrl
    logo.set(dto)
    const saved = await logo.save()
    if (dto.imageUrl && dto.imageUrl !== previousImageUrl) {
      await this.mediaService.removeByUrl(previousImageUrl)
    }
    return saved
  }

  async delete(id: string): Promise<void> {
    const logo = await this.findById(id)
    await logo.deleteOne()
    await this.mediaService.removeByUrl(logo.imageUrl)
  }
}

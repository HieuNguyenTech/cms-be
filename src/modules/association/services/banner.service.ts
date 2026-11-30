import { Injectable, NotFoundException } from '@nestjs/common'
import { InjectModel } from '@nestjs/mongoose'
import { Model } from 'mongoose'
import { MediaService } from '@app/modules/media/services/media.service'
import { CreateBannerDto, UpdateBannerDto } from '../dto/banner.dto'
import { Banner, BannerDocument } from '../schemas/banner.schema'

@Injectable()
export class BannerService {
  constructor(
    @InjectModel(Banner.name) private readonly bannerModel: Model<Banner>,
    private readonly mediaService: MediaService
  ) {}

  findAll(): Promise<BannerDocument[]> {
    return this.bannerModel.find().sort({ order: 1, createdAt: 1, _id: 1 }).exec()
  }

  async findById(id: string): Promise<BannerDocument> {
    const banner = await this.bannerModel.findById(id).exec()
    if (!banner) throw new NotFoundException('Banner not found')
    return banner
  }

  create(dto: CreateBannerDto): Promise<BannerDocument> {
    return this.bannerModel.create(dto)
  }

  async update(id: string, dto: UpdateBannerDto): Promise<BannerDocument> {
    const banner = await this.findById(id)
    banner.set(dto)
    return banner.save()
  }

  async delete(id: string): Promise<void> {
    const banner = await this.findById(id)
    await banner.deleteOne()
    await this.mediaService.removeByUrl(banner.imageUrl)
  }
}

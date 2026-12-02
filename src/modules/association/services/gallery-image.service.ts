import { Injectable, NotFoundException } from '@nestjs/common'
import { InjectModel } from '@nestjs/mongoose'
import { Model } from 'mongoose'
import { MediaService } from '@app/modules/media/services/media.service'
import { CreateGalleryImageDto, UpdateGalleryImageDto } from '../dto/gallery-image.dto'
import { GalleryImage, GalleryImageDocument } from '../schemas/gallery-image.schema'

@Injectable()
export class GalleryImageService {
  constructor(
    @InjectModel(GalleryImage.name) private readonly imageModel: Model<GalleryImage>,
    private readonly mediaService: MediaService
  ) {}

  findAll(): Promise<GalleryImageDocument[]> {
    return this.imageModel.find().sort({ order: 1, createdAt: 1, _id: 1 }).exec()
  }

  async findById(id: string): Promise<GalleryImageDocument> {
    const image = await this.imageModel.findById(id).exec()
    if (!image) throw new NotFoundException('Gallery image not found')
    return image
  }

  create(dto: CreateGalleryImageDto): Promise<GalleryImageDocument> {
    return this.imageModel.create(dto)
  }

  async update(id: string, dto: UpdateGalleryImageDto): Promise<GalleryImageDocument> {
    const image = await this.findById(id)
    const previousImageUrl = image.imageUrl
    image.set(dto)
    const saved = await image.save()
    if (dto.imageUrl && dto.imageUrl !== previousImageUrl) {
      await this.mediaService.removeByUrl(previousImageUrl)
    }
    return saved
  }

  async delete(id: string): Promise<void> {
    const image = await this.findById(id)
    await image.deleteOne()
    await this.mediaService.removeByUrl(image.imageUrl)
  }
}

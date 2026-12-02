import { Injectable, NotFoundException } from '@nestjs/common'
import { InjectModel } from '@nestjs/mongoose'
import { Model } from 'mongoose'
import { MediaService } from '@app/modules/media/services/media.service'
import { CreateVideoDto, UpdateVideoDto } from '../dto/video.dto'
import { Video, VideoDocument } from '../schemas/video.schema'

@Injectable()
export class VideoService {
  constructor(
    @InjectModel(Video.name) private readonly videoModel: Model<Video>,
    private readonly mediaService: MediaService
  ) {}

  findAll(): Promise<VideoDocument[]> {
    return this.videoModel.find().sort({ order: 1, createdAt: 1, _id: 1 }).exec()
  }

  async findById(id: string): Promise<VideoDocument> {
    const video = await this.videoModel.findById(id).exec()
    if (!video) throw new NotFoundException('Video not found')
    return video
  }

  create(dto: CreateVideoDto): Promise<VideoDocument> {
    return this.videoModel.create(dto)
  }

  async update(id: string, dto: UpdateVideoDto): Promise<VideoDocument> {
    const video = await this.findById(id)
    const previousUrl = video.videoUrl
    video.set(dto)
    const saved = await video.save()
    // The file of an uploaded video goes when the video points elsewhere; a link is left alone.
    if (dto.videoUrl && dto.videoUrl !== previousUrl) await this.mediaService.removeByUrl(previousUrl)
    return saved
  }

  async delete(id: string): Promise<void> {
    const video = await this.findById(id)
    await video.deleteOne()
    await this.mediaService.removeByUrl(video.videoUrl)
  }
}

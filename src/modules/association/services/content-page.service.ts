import { Injectable, NotFoundException, OnModuleInit } from '@nestjs/common'
import { InjectModel } from '@nestjs/mongoose'
import { Model } from 'mongoose'
import { rejectDuplicate } from '@app/common/database/duplicate-key'
import { MediaService } from '@app/modules/media/services/media.service'
import { SaveContentPageDto } from '../dto/content-page.dto'
import { CONTENT_PAGE_KEYS, ContentPage, ContentPageDocument } from '../schemas/content-page.schema'

@Injectable()
export class ContentPageService implements OnModuleInit {
  constructor(
    @InjectModel(ContentPage.name) private readonly pageModel: Model<ContentPage>,
    private readonly mediaService: MediaService
  ) {}

  async onModuleInit() {
    await this.pageModel.init() // make sure the unique index exists before the first write
  }

  /** `null` while the page has never been saved. */
  async findByKey(key: string): Promise<ContentPageDocument | null> {
    if (!CONTENT_PAGE_KEYS.includes(key)) throw new NotFoundException('Page not found')
    return this.pageModel.findOne({ key }).exec()
  }

  /** Creates the content of the page, or replaces it. */
  async save(key: string, dto: SaveContentPageDto): Promise<ContentPageDocument> {
    const page = (await this.findByKey(key)) ?? new this.pageModel({ key })
    const previousCover = page.coverImageUrl
    page.set(dto)
    // Two first saves at once: only one of them can create the page.
    const saved = await rejectDuplicate(page.save(), 'The page was saved by someone else. Try again')
    if (previousCover && previousCover !== saved.coverImageUrl) {
      await this.mediaService.removeByUrl(previousCover)
    }
    return saved
  }
}

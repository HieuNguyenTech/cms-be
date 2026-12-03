import { Injectable, OnModuleInit } from '@nestjs/common'
import { InjectModel } from '@nestjs/mongoose'
import { Model } from 'mongoose'
import { MediaService } from '@app/modules/media/services/media.service'
import { rejectDuplicate } from '@app/common/database/duplicate-key'
import { SaveCouncilPageDto } from '../dto/council-page.dto'
import { COUNCIL_KEY, CouncilPage, CouncilPageDocument } from '../schemas/council-page.schema'

/** The addresses of the photos of the experts. */
function avatarUrls(page: { experts?: { avatarUrl?: string }[] } | null): string[] {
  return (page?.experts ?? []).map((expert) => expert.avatarUrl).filter((url): url is string => !!url)
}

@Injectable()
export class CouncilPageService implements OnModuleInit {
  constructor(
    @InjectModel(CouncilPage.name) private readonly pageModel: Model<CouncilPage>,
    private readonly mediaService: MediaService
  ) {}

  async onModuleInit() {
    await this.pageModel.init() // make sure the unique index exists before the first write
  }

  /** `null` while the page has never been saved. */
  find(): Promise<CouncilPageDocument | null> {
    return this.pageModel.findOne({ key: COUNCIL_KEY }).exec()
  }

  /** Creates the content of the page, or replaces it. */
  async save(dto: SaveCouncilPageDto): Promise<CouncilPageDocument> {
    const page = (await this.find()) ?? new this.pageModel({ key: COUNCIL_KEY })
    const previous = avatarUrls(page)
    page.set(dto)
    // Two first saves at once: only one of them can create the page.
    const saved = await rejectDuplicate(page.save(), 'The page was saved by someone else. Try again')
    // A photo that was replaced or removed no longer needs its file.
    const kept = new Set(avatarUrls(saved))
    for (const url of previous) {
      if (!kept.has(url)) await this.mediaService.removeByUrl(url)
    }
    return saved
  }
}

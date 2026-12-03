import { Injectable, NotFoundException, OnModuleInit } from '@nestjs/common'
import { InjectModel } from '@nestjs/mongoose'
import { Model } from 'mongoose'
import { rejectDuplicate } from '@app/common/database/duplicate-key'
import { MediaService } from '@app/modules/media/services/media.service'
import { SaveProcedurePageDto } from '../dto/procedure-page.dto'
import { PROCEDURE_KEYS, ProcedurePage, ProcedurePageDocument } from '../schemas/procedure-page.schema'

/** The addresses of the templates of a page, in every language. */
function fileUrls(page: { files?: { url?: { vi?: string; en?: string } }[] } | null): string[] {
  return (page?.files ?? [])
    .flatMap((file) => [file.url?.vi, file.url?.en])
    .filter((url): url is string => !!url)
}

@Injectable()
export class ProcedurePageService implements OnModuleInit {
  constructor(
    @InjectModel(ProcedurePage.name) private readonly pageModel: Model<ProcedurePage>,
    private readonly mediaService: MediaService
  ) {}

  async onModuleInit() {
    await this.pageModel.init() // make sure the unique index exists before the first write
  }

  /** `null` while the page has never been saved. */
  async findByKey(key: string): Promise<ProcedurePageDocument | null> {
    if (!(PROCEDURE_KEYS as readonly string[]).includes(key)) throw new NotFoundException('Page not found')
    return this.pageModel.findOne({ key }).exec()
  }

  /** Creates the content of the page, or replaces it. */
  async save(key: string, dto: SaveProcedurePageDto): Promise<ProcedurePageDocument> {
    const page = (await this.findByKey(key)) ?? new this.pageModel({ key })
    const previous = fileUrls(page)
    page.set(dto)
    // Two first saves at once: only one of them can create the page.
    const saved = await rejectDuplicate(page.save(), 'The page was saved by someone else. Try again')
    const kept = new Set(fileUrls(saved))
    // A template that was replaced or removed no longer needs its file.
    for (const url of previous) {
      if (!kept.has(url)) await this.mediaService.removeByUrl(url)
    }
    return saved
  }
}

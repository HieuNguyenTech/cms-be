import { ContentPageDocument } from '../schemas/content-page.schema'
import { LocalizedText } from '../schemas/localized-text.schema'

const localized = (text?: LocalizedText): LocalizedText => ({ vi: text?.vi ?? '', en: text?.en ?? '' })

export class ContentPageResponse {
  key: string
  description: LocalizedText
  coverImageUrl: string
  coverCaption: LocalizedText
  content: LocalizedText
  /** `null` while the page has never been saved. */
  updatedAt: Date | null

  static from(key: string, page: ContentPageDocument | null): ContentPageResponse {
    return {
      key,
      description: localized(page?.description),
      coverImageUrl: page?.coverImageUrl ?? '',
      coverCaption: localized(page?.coverCaption),
      content: localized(page?.content),
      updatedAt: page?.updatedAt ?? null
    }
  }
}

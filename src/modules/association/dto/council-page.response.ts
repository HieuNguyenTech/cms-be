import { CouncilPageDocument } from '../schemas/council-page.schema'
import { LocalizedText } from '../schemas/localized-text.schema'

const localized = (text?: LocalizedText): LocalizedText => ({ vi: text?.vi ?? '', en: text?.en ?? '' })

export class CouncilPageResponse {
  description: LocalizedText
  expertsEyebrow: LocalizedText
  expertsTitle: LocalizedText
  experts: { name: LocalizedText; field: LocalizedText; organization: LocalizedText; avatarUrl: string }[]
  processTitle: LocalizedText
  steps: { title: LocalizedText; description: LocalizedText }[]
  /** `null` while the page has never been saved. */
  updatedAt: Date | null

  static from(page: CouncilPageDocument | null): CouncilPageResponse {
    return {
      description: localized(page?.description),
      expertsEyebrow: localized(page?.expertsEyebrow),
      expertsTitle: localized(page?.expertsTitle),
      experts: (page?.experts ?? []).map((item) => ({
        name: localized(item.name),
        field: localized(item.field),
        organization: localized(item.organization),
        avatarUrl: item.avatarUrl ?? ''
      })),
      processTitle: localized(page?.processTitle),
      steps: (page?.steps ?? []).map((item) => ({
        title: localized(item.title),
        description: localized(item.description)
      })),
      updatedAt: page?.updatedAt ?? null
    }
  }
}

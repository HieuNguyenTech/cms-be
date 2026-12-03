import {
  ProcedureCallout,
  ProcedureFile,
  ProcedureInfoCard,
  ProcedurePageDocument,
  ProcedureStep
} from '../schemas/procedure-page.schema'
import { LocalizedText } from '../schemas/localized-text.schema'

const localized = (text?: LocalizedText): LocalizedText => ({ vi: text?.vi ?? '', en: text?.en ?? '' })

export class ProcedurePageResponse {
  key: string
  description: LocalizedText
  infoCards: { label: LocalizedText; value: LocalizedText }[]
  stepsTitle: LocalizedText
  steps: { title: LocalizedText; description: LocalizedText }[]
  filesTitle: LocalizedText
  files: { title: LocalizedText; description: LocalizedText; url: LocalizedText }[]
  callout: {
    title: LocalizedText
    description: LocalizedText
    buttonLabel: LocalizedText
    buttonUrl: LocalizedText
  }
  /** `null` while the page has never been saved. */
  updatedAt: Date | null

  static from(key: string, page: ProcedurePageDocument | null): ProcedurePageResponse {
    const callout: Partial<ProcedureCallout> = page?.callout ?? {}
    return {
      key,
      description: localized(page?.description),
      infoCards: (page?.infoCards ?? []).map((item: ProcedureInfoCard) => ({
        label: localized(item.label),
        value: localized(item.value)
      })),
      stepsTitle: localized(page?.stepsTitle),
      steps: (page?.steps ?? []).map((item: ProcedureStep) => ({
        title: localized(item.title),
        description: localized(item.description)
      })),
      filesTitle: localized(page?.filesTitle),
      files: (page?.files ?? []).map((item: ProcedureFile) => ({
        title: localized(item.title),
        description: localized(item.description),
        url: localized(item.url)
      })),
      callout: {
        title: localized(callout.title),
        description: localized(callout.description),
        buttonLabel: localized(callout.buttonLabel),
        buttonUrl: localized(callout.buttonUrl)
      },
      updatedAt: page?.updatedAt ?? null
    }
  }
}

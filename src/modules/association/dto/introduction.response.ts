import { LocalizedText } from '../schemas/localized-text.schema'
import { IntroductionCategoryResponse } from './introduction-category.response'

/** The introduction menu: the fixed parent and its categories. */
export class IntroductionResponse {
  slug: LocalizedText
  categories: IntroductionCategoryResponse[]
}

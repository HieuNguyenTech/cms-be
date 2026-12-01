import { IntroductionCategoryDocument } from '../schemas/introduction-category.schema'
import { LocalizedText } from '../schemas/localized-text.schema'

const localized = ({ vi, en }: LocalizedText): LocalizedText => ({ vi, en })

export class IntroductionCategoryResponse {
  id: string
  name: LocalizedText
  slug: LocalizedText
  description: LocalizedText
  coverImageUrl: string
  coverCaption: LocalizedText
  content: LocalizedText
  order: number
  updatedAt: Date

  static from(category: IntroductionCategoryDocument): IntroductionCategoryResponse {
    return {
      id: category.id as string,
      name: localized(category.name),
      slug: localized(category.slug),
      description: localized(category.description),
      coverImageUrl: category.coverImageUrl,
      coverCaption: localized(category.coverCaption),
      content: localized(category.content),
      order: category.order,
      updatedAt: category.updatedAt
    }
  }
}

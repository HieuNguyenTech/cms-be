import { LocalizedText } from '../../association/schemas/localized-text.schema'
import { BlogCategoryDocument } from '../schemas/blog-category.schema'

const localized = ({ vi, en }: LocalizedText): LocalizedText => ({ vi, en })

export class BlogCategoryResponse {
  id: string
  name: LocalizedText
  slug: LocalizedText
  description: LocalizedText
  order: number

  static from(category: BlogCategoryDocument): BlogCategoryResponse {
    return {
      id: category.id as string,
      name: localized(category.name),
      slug: localized(category.slug),
      description: localized(category.description),
      order: category.order
    }
  }
}

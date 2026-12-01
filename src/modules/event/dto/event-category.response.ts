import { LocalizedText } from '../../association/schemas/localized-text.schema'
import { EventCategoryDocument } from '../schemas/event-category.schema'

const localized = ({ vi, en }: LocalizedText): LocalizedText => ({ vi, en })

export class EventCategoryResponse {
  id: string
  name: LocalizedText
  slug: LocalizedText
  order: number

  static from(category: EventCategoryDocument): EventCategoryResponse {
    return {
      id: category.id as string,
      name: localized(category.name),
      slug: localized(category.slug),
      order: category.order
    }
  }
}

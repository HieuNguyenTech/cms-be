import { NewsletterSubscriberDocument } from '../schemas/newsletter-subscriber.schema'

export class NewsletterSubscriberResponse {
  id: string
  email: string
  createdAt: Date

  static from(subscriber: NewsletterSubscriberDocument): NewsletterSubscriberResponse {
    return { id: subscriber.id, email: subscriber.email, createdAt: subscriber.createdAt }
  }
}

import { Injectable, NotFoundException } from '@nestjs/common'
import { InjectModel } from '@nestjs/mongoose'
import { Model } from 'mongoose'
import { paginate } from '@app/common/pagination/paginate'
import { ListQueryDto, Paginated } from '@app/common/pagination/pagination'
import { NewsletterSubscriber, NewsletterSubscriberDocument } from '../schemas/newsletter-subscriber.schema'

@Injectable()
export class NewsletterSubscriberService {
  constructor(
    @InjectModel(NewsletterSubscriber.name)
    private readonly subscriberModel: Model<NewsletterSubscriber>
  ) {}

  /** Newest first. */
  findPage(query: ListQueryDto): Promise<Paginated<NewsletterSubscriberDocument>> {
    return paginate(this.subscriberModel, query, { searchFields: ['email'], sort: { createdAt: -1 } })
  }

  /** An address already on the list is left as it is. */
  async subscribe(email: string): Promise<void> {
    try {
      await this.subscriberModel.updateOne({ email }, { $setOnInsert: { email } }, { upsert: true }).exec()
    } catch (error) {
      // The same address sent twice at once: the other request stored it.
      if ((error as { code?: number }).code !== 11000) throw error
    }
  }

  async delete(id: string): Promise<void> {
    const result = await this.subscriberModel.deleteOne({ _id: id }).exec()
    if (!result.deletedCount) throw new NotFoundException('Subscriber not found')
  }
}

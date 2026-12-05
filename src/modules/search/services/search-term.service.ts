import { Injectable } from '@nestjs/common'
import { InjectModel } from '@nestjs/mongoose'
import { FilterQuery, Model } from 'mongoose'
import { withSearch } from '@app/common/pagination/paginate'
import { Publication } from '@app/modules/association/schemas/publication.schema'
import { BlogPost, BlogPostStatus } from '@app/modules/blog/schemas/blog-post.schema'
import { CalendarEvent, EventStatus } from '@app/modules/event/schemas/event.schema'
import { LegalDocument } from '@app/modules/legal/schemas/legal-document.schema'
import { Product, ProductStatus } from '@app/modules/product/schemas/product.schema'
import { ResearchProject } from '@app/modules/research/schemas/research-project.schema'
import { SearchTerm } from '../schemas/search-term.schema'

export const POPULAR_LIMIT = 5
/** A text is popular only once searched this often. */
export const POPULAR_MIN_COUNT = 3
/** Texts nobody searched for this long are no longer offered. */
const POPULAR_DAYS = 90

const toKey = (term: string) => term.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/đ/g, 'd')

/** Whether what a visitor may read of a collection contains a text. */
const lookIn =
  <T>(model: Model<T>, filter: FilterQuery<T>, fields: readonly string[]) =>
  async (term: string) =>
    Boolean(await model.exists(withSearch(filter, term, fields)))

@Injectable()
export class SearchTermService {
  private readonly content: ((term: string) => Promise<boolean>)[]

  constructor(
    @InjectModel(SearchTerm.name) private readonly termModel: Model<SearchTerm>,
    @InjectModel(Product.name) products: Model<Product>,
    @InjectModel(LegalDocument.name) documents: Model<LegalDocument>,
    @InjectModel(BlogPost.name) posts: Model<BlogPost>,
    @InjectModel(CalendarEvent.name) events: Model<CalendarEvent>,
    @InjectModel(ResearchProject.name) projects: Model<ResearchProject>,
    @InjectModel(Publication.name) publications: Model<Publication>
  ) {
    const titles = ['title.vi', 'title.en']
    this.content = [
      lookIn(products, { status: ProductStatus.Approved, isPublished: { $ne: false } }, [
        'name',
        'code',
        'species'
      ]),
      lookIn(documents, {}, ['title', 'number']),
      lookIn(posts, { status: BlogPostStatus.Published }, titles),
      lookIn(events, { status: EventStatus.Published }, titles),
      lookIn(projects, { isPublished: true, approvalStatus: 'approved' }, [...titles, 'code']),
      lookIn(publications, {}, ['title'])
    ]
  }

  /**
   * Counts a search. Only a text that the website's own content contains is kept: anyone can send
   * one, and the popular ones are shown to every visitor.
   */
  async record(term: string): Promise<void> {
    if (!(await this.isFound(term))) return
    await this.termModel.updateOne(
      { key: toKey(term) },
      { $set: { term, searchedAt: new Date() }, $inc: { count: 1 } },
      { upsert: true }
    )
  }

  /** The most searched texts of late, the most frequent first. */
  async popular(): Promise<string[]> {
    const since = new Date(Date.now() - POPULAR_DAYS * 24 * 60 * 60 * 1000)
    const terms = await this.termModel
      .find({ count: { $gte: POPULAR_MIN_COUNT }, searchedAt: { $gte: since } })
      .sort({ count: -1, searchedAt: -1, _id: 1 })
      .limit(POPULAR_LIMIT)
      .exec()
    return terms.map((item) => item.term)
  }

  private async isFound(term: string): Promise<boolean> {
    for (const contains of this.content) {
      if (await contains(term)) return true
    }
    return false
  }
}

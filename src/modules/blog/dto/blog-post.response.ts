import { LocalizedText } from '../../association/schemas/localized-text.schema'
import { BlogCategoryDocument } from '../schemas/blog-category.schema'
import { BlogPostDocument, BlogPostStatus } from '../schemas/blog-post.schema'
import { LocalizedList } from '../schemas/localized-list.schema'
import { BlogCategoryResponse } from './blog-category.response'

const localized = ({ vi, en }: LocalizedText): LocalizedText => ({ vi, en })
const localizedList = ({ vi, en }: LocalizedList): LocalizedList => ({ vi: [...vi], en: [...en] })

/** A post in a list: what a card needs, without the content. */
export class BlogPostSummaryResponse {
  id: string
  categoryId: string
  /** Set once the request of its member was approved. */
  approvedAt?: Date
  status: BlogPostStatus
  title: LocalizedText
  slug: LocalizedText
  description: LocalizedText
  tags: LocalizedList
  coverImageUrl: string
  featuredImageUrl: string
  createdAt: Date
  updatedAt: Date

  static from(post: BlogPostDocument): BlogPostSummaryResponse {
    return {
      id: post.id as string,
      categoryId: post.categoryId.toString(),
      approvedAt: post.approvedAt,
      status: post.status,
      title: localized(post.title),
      slug: localized(post.slug),
      description: localized(post.description),
      tags: localizedList(post.tags),
      coverImageUrl: post.coverImageUrl,
      featuredImageUrl: post.featuredImageUrl,
      createdAt: post.createdAt,
      updatedAt: post.updatedAt
    }
  }
}

/** A single post, with its category and related posts filled in. */
export class BlogPostResponse extends BlogPostSummaryResponse {
  content: LocalizedText
  category: BlogCategoryResponse | null
  relatedPostIds: string[]
  relatedPosts: BlogPostSummaryResponse[]
  seoImageUrl: string
  seoTitle: LocalizedText
  seoDescription: LocalizedText
  seoKeywords: LocalizedList

  static fromDetail(detail: {
    post: BlogPostDocument
    category: BlogCategoryDocument | null
    relatedPostIds: string[]
    relatedPosts: BlogPostDocument[]
  }): BlogPostResponse {
    const { post, category, relatedPostIds, relatedPosts } = detail
    return {
      ...BlogPostSummaryResponse.from(post),
      content: localized(post.content),
      category: category && BlogCategoryResponse.from(category),
      relatedPostIds,
      relatedPosts: relatedPosts.map((related) => BlogPostSummaryResponse.from(related)),
      seoImageUrl: post.seoImageUrl,
      seoTitle: localized(post.seoTitle),
      seoDescription: localized(post.seoDescription),
      seoKeywords: localizedList(post.seoKeywords)
    }
  }
}

export class BlogPostImportResponse {
  created: number
  /** `row` counts the posts sent from 1. */
  failed: { row: number; title: string; message: string }[]
}

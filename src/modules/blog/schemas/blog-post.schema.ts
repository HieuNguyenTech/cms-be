import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose'
import { HydratedDocument, SchemaTypes, Types } from 'mongoose'
import { LocalizedText, LocalizedTextSchema } from '../../association/schemas/localized-text.schema'
import { BlogCategory } from './blog-category.schema'
import { LocalizedList, LocalizedListSchema } from './localized-list.schema'

/** Every field that holds an image URL. */
export const BLOG_IMAGE_FIELDS = ['coverImageUrl', 'featuredImageUrl', 'seoImageUrl'] as const

export enum BlogPostStatus {
  Draft = 'draft',
  Published = 'published'
}

@Schema({ timestamps: true, versionKey: false })
export class BlogPost {
  /** The member who wrote it. Absent for records of the office. */
  @Prop({ type: SchemaTypes.ObjectId, index: true })
  memberId?: Types.ObjectId

  @Prop({ type: SchemaTypes.ObjectId, ref: BlogCategory.name, required: true, index: true })
  categoryId: Types.ObjectId

  /** When the request of its member was approved. It then takes no change by them. */
  @Prop() approvedAt?: Date

  /** Visitors only see published posts. */
  @Prop({ type: String, enum: BlogPostStatus, default: BlogPostStatus.Draft })
  status: BlogPostStatus

  @Prop({ type: LocalizedTextSchema, required: true })
  title: LocalizedText

  /** Used in the page URL, unique in each language. */
  @Prop({ type: LocalizedTextSchema, required: true })
  slug: LocalizedText

  @Prop({ type: LocalizedTextSchema, default: () => ({}) })
  description: LocalizedText

  /** Stored as sent. A client that renders it as HTML must sanitize it. */
  @Prop({ type: LocalizedTextSchema, default: () => ({}) })
  content: LocalizedText

  @Prop({ type: LocalizedListSchema, default: () => ({}) })
  tags: LocalizedList

  /** Image fields are empty when the post has no such image. */
  @Prop({ type: String, default: '' })
  coverImageUrl: string

  @Prop({ type: String, default: '' })
  featuredImageUrl: string

  /** Shown in this order. */
  @Prop({ type: [{ type: SchemaTypes.ObjectId }], default: [] })
  relatedPostIds: Types.ObjectId[]

  @Prop({ type: String, default: '' })
  seoImageUrl: string

  @Prop({ type: LocalizedTextSchema, default: () => ({}) })
  seoTitle: LocalizedText

  @Prop({ type: LocalizedTextSchema, default: () => ({}) })
  seoDescription: LocalizedText

  @Prop({ type: LocalizedListSchema, default: () => ({}) })
  seoKeywords: LocalizedList

  /** Set by Mongoose. */
  createdAt: Date
  updatedAt: Date
}

export type BlogPostDocument = HydratedDocument<BlogPost>
export const BlogPostSchema = SchemaFactory.createForClass(BlogPost)

BlogPostSchema.index({ 'slug.vi': 1 }, { unique: true })
BlogPostSchema.index({ 'slug.en': 1 }, { unique: true })
BlogPostSchema.index({ createdAt: -1, _id: -1 })
BlogPostSchema.index({ status: 1, createdAt: -1, _id: -1 })

import { BadRequestException, Injectable, NotFoundException, OnModuleInit } from '@nestjs/common'
import { InjectModel } from '@nestjs/mongoose'
import { FilterQuery, Model } from 'mongoose'
import { rejectDuplicate } from '@app/common/database/duplicate-key'
import { Paginated } from '@app/common/pagination/pagination'
import { MediaService } from '@app/modules/media/services/media.service'
import { CreateBlogPostDto, ManageBlogPostQueryDto, UpdateBlogPostDto } from '../dto/blog-post.dto'
import { BlogCategory, BlogCategoryDocument } from '../schemas/blog-category.schema'
import { BLOG_IMAGE_FIELDS, BlogPost, BlogPostDocument, BlogPostStatus } from '../schemas/blog-post.schema'

const DUPLICATE_SLUG = 'A post with this slug already exists'

export interface BlogPostDetail {
  post: BlogPostDocument
  category: BlogCategoryDocument | null
  relatedPostIds: string[]
  relatedPosts: BlogPostDocument[]
}

const imagesOf = (post: BlogPostDocument): string[] =>
  BLOG_IMAGE_FIELDS.map((field) => post[field]).filter(Boolean)

@Injectable()
export class BlogPostService implements OnModuleInit {
  constructor(
    @InjectModel(BlogPost.name) private readonly postModel: Model<BlogPost>,
    @InjectModel(BlogCategory.name) private readonly categoryModel: Model<BlogCategory>,
    private readonly mediaService: MediaService
  ) {}

  async onModuleInit() {
    await this.postModel.init() // make sure unique indexes exist before the first write
  }

  /** Newest first. The content is not loaded. */
  async findPage(query: ManageBlogPostQueryDto): Promise<Paginated<BlogPostDocument>> {
    const { page, limit, categoryId, tag, status } = query
    const filter: FilterQuery<BlogPost> = {}
    if (status) filter.status = status
    if (categoryId) filter.categoryId = categoryId
    if (tag) filter.$or = [{ 'tags.vi': tag }, { 'tags.en': tag }]
    const [items, total] = await Promise.all([
      this.postModel
        .find(filter)
        .select('-content')
        .sort({ createdAt: -1, _id: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .exec(),
      this.postModel.countDocuments(filter).exec()
    ])
    return new Paginated(items, total, page, limit)
  }

  findById(id: string): Promise<BlogPostDocument> {
    return this.findOne({ _id: id })
  }

  findPublishedById(id: string): Promise<BlogPostDocument> {
    return this.findOne({ _id: id, status: BlogPostStatus.Published })
  }

  findPublishedBySlug(lang: 'vi' | 'en', slug: string): Promise<BlogPostDocument> {
    return this.findOne({ [`slug.${lang}`]: slug, status: BlogPostStatus.Published })
  }

  /**
   * Loads what a single post refers to. Related posts keep their stored order.
   * With a `status`, related posts in any other status are left out.
   */
  async detail(post: BlogPostDocument, status?: BlogPostStatus): Promise<BlogPostDetail> {
    const filter: FilterQuery<BlogPost> = { _id: { $in: post.relatedPostIds } }
    if (status) filter.status = status
    const [category, related] = await Promise.all([
      this.categoryModel.findById(post.categoryId).exec(),
      this.postModel.find(filter).select('-content').exec()
    ])
    const byId = new Map(related.map((item) => [item.id as string, item]))
    const relatedPosts = post.relatedPostIds.flatMap((id) => byId.get(id.toString()) ?? [])
    const relatedPostIds = relatedPosts.map((item) => item.id as string)
    return { post, category, relatedPostIds, relatedPosts }
  }

  async create(dto: CreateBlogPostDto): Promise<BlogPostDocument> {
    await this.checkReferences(dto)
    return rejectDuplicate(this.postModel.create(dto), DUPLICATE_SLUG)
  }

  async update(id: string, dto: UpdateBlogPostDto): Promise<BlogPostDocument> {
    const post = await this.findById(id)
    await this.checkReferences(dto, post.id as string)
    const previousImages = imagesOf(post)
    post.set(dto)
    const saved = await rejectDuplicate(post.save(), DUPLICATE_SLUG)
    await this.removeUnusedImages(previousImages)
    return saved
  }

  async delete(id: string): Promise<void> {
    const post = await this.findById(id)
    await post.deleteOne()
    // Removing a link is not an update of the other post.
    await this.postModel.updateMany(
      { relatedPostIds: post._id },
      { $pull: { relatedPostIds: post._id } },
      { timestamps: false }
    )
    await this.removeUnusedImages(imagesOf(post))
  }

  private async findOne(filter: FilterQuery<BlogPost>): Promise<BlogPostDocument> {
    const post = await this.postModel.findOne(filter).exec()
    if (!post) throw new NotFoundException('Blog post not found')
    return post
  }

  /** The category and the related posts must exist. */
  private async checkReferences(dto: UpdateBlogPostDto, ownId?: string): Promise<void> {
    if (dto.categoryId && !(await this.categoryModel.exists({ _id: dto.categoryId }))) {
      throw new BadRequestException('Blog category not found')
    }
    const ids = dto.relatedPostIds
    if (!ids?.length) return
    if (ownId && ids.some((id) => id.toLowerCase() === ownId)) {
      throw new BadRequestException('A post cannot be related to itself')
    }
    if ((await this.postModel.countDocuments({ _id: { $in: ids } })) !== ids.length) {
      throw new BadRequestException('Related post not found')
    }
  }

  /** Deletes uploaded files that no post uses any more. One image may serve several fields. */
  private async removeUnusedImages(urls: string[]): Promise<void> {
    for (const url of new Set(urls)) {
      const used = await this.postModel.exists({ $or: BLOG_IMAGE_FIELDS.map((field) => ({ [field]: url })) })
      if (!used) await this.mediaService.removeByUrl(url)
    }
  }
}

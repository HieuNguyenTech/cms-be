import { BadRequestException, Injectable, NotFoundException, OnModuleInit } from '@nestjs/common'
import { InjectModel } from '@nestjs/mongoose'
import { FilterQuery, Model, Types } from 'mongoose'
import { rejectDuplicate } from '@app/common/database/duplicate-key'
import { paginate } from '@app/common/pagination/paginate'
import { Paginated } from '@app/common/pagination/pagination'
import { MediaService } from '@app/modules/media/services/media.service'
import {
  BlogPostExportQueryDto,
  CreateBlogPostDto,
  ManageBlogPostQueryDto,
  UpdateBlogPostDto
} from '../dto/blog-post.dto'
import { BlogCategory, BlogCategoryDocument } from '../schemas/blog-category.schema'
import { BLOG_IMAGE_FIELDS, BlogPost, BlogPostDocument, BlogPostStatus } from '../schemas/blog-post.schema'

import { ApprovalStatus, ApprovalType } from '../../approval/approval.types'
import { ApprovalService } from '../../approval/services/approval.service'
import { PublishingType } from '../../publishing/publishing.types'
import { PublishingService } from '../../publishing/services/publishing.service'
import { BLOG_PERMISSIONS } from '../blog.permissions'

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
    private readonly approvals: ApprovalService,
    private readonly mediaService: MediaService,
    private readonly publishing: PublishingService
  ) {}

  async onModuleInit() {
    await this.postModel.init() // make sure unique indexes exist before the first write
    this.publishing.register({
      type: PublishingType.Blog,
      permission: BLOG_PERMISSIONS.Manage,
      title: async (id) => {
        const { title } = await this.findById(id)
        return title.vi || title.en || ''
      },
      publish: async (id) => {
        await this.update(id, { status: BlogPostStatus.Published }, { scheduled: true })
      }
    })
  }

  /** Newest first. The content is not loaded. */
  findPage(query: ManageBlogPostQueryDto): Promise<Paginated<BlogPostDocument>> {
    const { categoryId, tag, status } = query
    const filter: FilterQuery<BlogPost> = {}
    if (status) filter.status = status
    if (categoryId) filter.categoryId = categoryId
    if (tag) filter.$or = [{ 'tags.vi': tag }, { 'tags.en': tag }]
    return paginate(this.postModel, query, {
      filter,
      searchFields: ['title.vi', 'title.en', 'description.vi', 'description.en'],
      sort: { createdAt: -1 },
      select: '-content'
    })
  }

  /** Every matching post with its content, newest first, for a spreadsheet. */
  findForExport(query: BlogPostExportQueryDto): Promise<BlogPostDocument[]> {
    const filter: FilterQuery<BlogPost> = {}
    if (query.status) filter.status = query.status
    if (query.categoryId) filter.categoryId = query.categoryId
    return this.postModel.find(filter).sort({ createdAt: -1 }).limit(5000).exec()
  }

  /** Adds each post like `create`, one after another; a row that fails does not stop the others. */
  async importMany(
    dtos: CreateBlogPostDto[]
  ): Promise<{ created: number; failed: { row: number; title: string; message: string }[] }> {
    const failed: { row: number; title: string; message: string }[] = []
    let created = 0
    for (const [index, dto] of dtos.entries()) {
      try {
        await this.create(dto)
        created++
      } catch (error) {
        failed.push({
          row: index + 1,
          title: dto.title.vi,
          message: error instanceof Error ? error.message : String(error)
        })
      }
    }
    return { created, failed }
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

  /** `memberId` is given for a post that a member writes. */
  async create(dto: CreateBlogPostDto, memberId?: Types.ObjectId): Promise<BlogPostDocument> {
    await this.checkReferences(dto)
    return rejectDuplicate(this.postModel.create({ ...dto, memberId }), DUPLICATE_SLUG)
  }

  /** `scheduled` when the publishing worker makes the change. */
  async update(id: string, dto: UpdateBlogPostDto, { scheduled = false } = {}): Promise<BlogPostDocument> {
    const post = await this.findById(id)
    const previousStatus = post.status
    await this.checkReferences(dto, post.id as string)
    const previousImages = imagesOf(post)
    post.set(dto)
    const saved = await rejectDuplicate(post.save(), DUPLICATE_SLUG)
    // Members cannot upload: an address they typed must never delete a file of the office.
    if (!saved.memberId) await this.removeUnusedImages(previousImages)
    if (dto.status === BlogPostStatus.Published) {
      await this.approvals.settle(ApprovalType.Blog, id, ApprovalStatus.Approved)
    }
    if (!scheduled && dto.status && dto.status !== previousStatus)
      await this.statusChangedByHand(id, dto.status)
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
    if (!post.memberId) await this.removeUnusedImages(imagesOf(post))
    await this.approvals.discard(ApprovalType.Blog, id)
    await this.publishing.discard(PublishingType.Blog, id)
  }

  /** Published by hand: the planned publishing is no longer needed. */
  async statusChangedByHand(id: string, status: BlogPostStatus): Promise<void> {
    if (status === BlogPostStatus.Published) await this.publishing.discard(PublishingType.Blog, id)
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

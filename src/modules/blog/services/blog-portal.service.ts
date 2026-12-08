import { Injectable, OnModuleInit } from '@nestjs/common'
import { ListQueryDto, Paginated } from '@app/common/pagination/pagination'
import { InjectModel } from '@nestjs/mongoose'
import { Model } from 'mongoose'
import { BlogPostResponse } from '../dto/blog-post.response'
import { ApprovalType } from '../../approval/approval.types'
import { OwnedContent } from '../../approval/owned-content'
import { ApprovalService } from '../../approval/services/approval.service'
import { MemberService } from '../../member/services/member.service'
import { PublishingType } from '../../publishing/publishing.types'
import { PublishingService } from '../../publishing/services/publishing.service'
import { BLOG_PERMISSIONS } from '../blog.permissions'
import { CreateOwnBlogPostDto, UpdateOwnBlogPostDto } from '../dto/blog-portal.dto'
import { MEMBER_NEWS_CATEGORY_ID } from '../schemas/blog-category.schema'
import { BlogPost, BlogPostDocument, BlogPostStatus } from '../schemas/blog-post.schema'
import { BlogPostService } from './blog-post.service'

/** What a signed-in member writes themselves. */
@Injectable()
export class BlogPortalService implements OnModuleInit {
  private owned: OwnedContent<BlogPost>

  constructor(
    @InjectModel(BlogPost.name) private readonly model: Model<BlogPost>,
    private readonly posts: BlogPostService,
    private readonly members: MemberService,
    private readonly approvals: ApprovalService,
    private readonly publishing: PublishingService
  ) {}

  onModuleInit() {
    this.publishing.registerOwner(PublishingType.Blog, (userId, id) => this.owned.checkApproved(userId, id))
    this.owned = new OwnedContent<BlogPost>(this.model, this.members, this.approvals, {
      type: ApprovalType.Blog,
      permission: BLOG_PERMISSIONS.Manage,
      name: 'Blog post',
      title: (post) => post.title.vi || post.title.en || '',
      isApproved: (post) => Boolean(post.approvedAt) || post.status === BlogPostStatus.Published,
      approve: (post) => {
        post.approvedAt = new Date()
      },
      show: (post, isPublished) => {
        // One that the office published has no date yet: without it, hiding would reopen it.
        post.approvedAt ??= new Date()
        post.status = isPublished ? BlogPostStatus.Published : BlogPostStatus.Draft
      },
      view: async (post) => BlogPostResponse.fromDetail(await this.posts.detail(post)),
      remove: (id) => this.posts.delete(id)
    })
  }

  findPage(userId: string, query: ListQueryDto): Promise<Paginated<BlogPostDocument>> {
    return this.owned.findPage(userId, query, ['title.vi', 'title.en'])
  }

  findOne(userId: string, id: string): Promise<BlogPostDocument> {
    return this.owned.findOne(userId, id)
  }

  async create(userId: string, dto: CreateOwnBlogPostDto): Promise<BlogPostDocument> {
    const memberId = await this.owned.memberId(userId)
    return this.posts.create({ ...dto, categoryId: MEMBER_NEWS_CATEGORY_ID }, memberId)
  }

  update(userId: string, id: string, dto: UpdateOwnBlogPostDto): Promise<BlogPostDocument> {
    return this.owned.change(userId, id, () => this.posts.update(id, dto))
  }

  async setVisibility(userId: string, id: string, isPublished: boolean): Promise<BlogPostDocument> {
    const record = await this.owned.setVisibility(userId, id, isPublished)
    await this.posts.statusChangedByHand(id, record.status)
    return record
  }

  delete(userId: string, id: string): Promise<void> {
    return this.owned.delete(userId, id)
  }
}

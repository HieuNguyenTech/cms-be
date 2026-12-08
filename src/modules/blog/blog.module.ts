import { Module } from '@nestjs/common'
import { MongooseModule } from '@nestjs/mongoose'
import { MediaModule } from '../media/media.module'
import { BlogCategoryController } from './controllers/blog-category.controller'
import { BlogPostManageController } from './controllers/blog-post-manage.controller'
import { BlogPostController } from './controllers/blog-post.controller'
import { BlogCategory, BlogCategorySchema } from './schemas/blog-category.schema'
import { BlogPost, BlogPostSchema } from './schemas/blog-post.schema'
import { BlogCategoryService } from './services/blog-category.service'
import { BlogPostService } from './services/blog-post.service'

import { ApprovalModule } from '../approval/approval.module'
import { PublishingModule } from '../publishing/publishing.module'

import { MemberModule } from '../member/member.module'

import { BlogPortalController } from './controllers/blog-portal.controller'

import { BlogPortalService } from './services/blog-portal.service'

@Module({
  imports: [
    MemberModule,
    ApprovalModule,
    PublishingModule,
    MediaModule,
    MongooseModule.forFeature([
      { name: BlogCategory.name, schema: BlogCategorySchema },
      { name: BlogPost.name, schema: BlogPostSchema }
    ])
  ],
  controllers: [BlogPortalController, BlogCategoryController, BlogPostController, BlogPostManageController],
  providers: [BlogPortalService, BlogCategoryService, BlogPostService]
})
export class BlogModule {}

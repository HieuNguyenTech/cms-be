import { Module } from '@nestjs/common'
import { MongooseModule } from '@nestjs/mongoose'
import { BannerController } from './controllers/banner.controller'
import { IntroductionCategoryController } from './controllers/introduction-category.controller'
import { IntroductionController } from './controllers/introduction.controller'
import { Banner, BannerSchema } from './schemas/banner.schema'
import { IntroductionCategory, IntroductionCategorySchema } from './schemas/introduction-category.schema'
import { BannerService } from './services/banner.service'
import { IntroductionCategoryService } from './services/introduction-category.service'
import { MediaModule } from '../media/media.module'
import { ContentPageController } from './controllers/content-page.controller'
import { ContentPage, ContentPageSchema } from './schemas/content-page.schema'
import { ContentPageService } from './services/content-page.service'

@Module({
  imports: [
    MediaModule,
    MongooseModule.forFeature([
      { name: Banner.name, schema: BannerSchema },
      { name: IntroductionCategory.name, schema: IntroductionCategorySchema },
      { name: ContentPage.name, schema: ContentPageSchema }
    ])
  ],
  controllers: [
    BannerController,
    IntroductionController,
    IntroductionCategoryController,
    ContentPageController
  ],
  providers: [BannerService, IntroductionCategoryService, ContentPageService]
})
export class AssociationModule {}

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

@Module({
  imports: [
    MediaModule,
    MongooseModule.forFeature([
      { name: Banner.name, schema: BannerSchema },
      { name: IntroductionCategory.name, schema: IntroductionCategorySchema }
    ])
  ],
  controllers: [BannerController, IntroductionController, IntroductionCategoryController],
  providers: [BannerService, IntroductionCategoryService]
})
export class AssociationModule {}

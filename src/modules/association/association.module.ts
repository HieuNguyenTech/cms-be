import { Module } from '@nestjs/common'
import { MongooseModule } from '@nestjs/mongoose'
import { BannerController } from './controllers/banner.controller'
import { LogoController } from './controllers/logo.controller'
import { IntroductionCategoryController } from './controllers/introduction-category.controller'
import { IntroductionController } from './controllers/introduction.controller'
import { GalleryImageController } from './controllers/gallery-image.controller'
import { GalleryImage, GalleryImageSchema } from './schemas/gallery-image.schema'
import { GalleryImageService } from './services/gallery-image.service'
import { VideoController } from './controllers/video.controller'
import { Video, VideoSchema } from './schemas/video.schema'
import { VideoService } from './services/video.service'
import { PublicationController } from './controllers/publication.controller'
import { Publication, PublicationSchema } from './schemas/publication.schema'
import { PublicationService } from './services/publication.service'
import { Banner, BannerSchema } from './schemas/banner.schema'
import { Logo, LogoSchema } from './schemas/logo.schema'
import { IntroductionCategory, IntroductionCategorySchema } from './schemas/introduction-category.schema'
import { BannerService } from './services/banner.service'
import { LogoService } from './services/logo.service'
import { IntroductionCategoryService } from './services/introduction-category.service'
import { MediaModule } from '../media/media.module'
import { ContentPageController } from './controllers/content-page.controller'
import { ContentPage, ContentPageSchema } from './schemas/content-page.schema'
import { ContentPageService } from './services/content-page.service'
import { ProcedurePageController } from './controllers/procedure-page.controller'
import { ProcedurePage, ProcedurePageSchema } from './schemas/procedure-page.schema'
import { ProcedurePageService } from './services/procedure-page.service'
import { CouncilPageController } from './controllers/council-page.controller'
import { CouncilPage, CouncilPageSchema } from './schemas/council-page.schema'
import { CouncilPageService } from './services/council-page.service'

@Module({
  imports: [
    MediaModule,
    MongooseModule.forFeature([
      { name: Banner.name, schema: BannerSchema },
      { name: Logo.name, schema: LogoSchema },
      { name: Video.name, schema: VideoSchema },
      { name: Publication.name, schema: PublicationSchema },
      { name: GalleryImage.name, schema: GalleryImageSchema },
      { name: IntroductionCategory.name, schema: IntroductionCategorySchema },
      { name: ContentPage.name, schema: ContentPageSchema },
      { name: ProcedurePage.name, schema: ProcedurePageSchema },
      { name: CouncilPage.name, schema: CouncilPageSchema }
    ])
  ],
  controllers: [
    BannerController,
    LogoController,
    GalleryImageController,
    VideoController,
    PublicationController,
    IntroductionController,
    IntroductionCategoryController,
    ContentPageController,
    ProcedurePageController,
    CouncilPageController
  ],
  providers: [
    BannerService,
    LogoService,
    GalleryImageService,
    VideoService,
    PublicationService,
    IntroductionCategoryService,
    ContentPageService,
    ProcedurePageService,
    CouncilPageService
  ]
})
export class AssociationModule {}

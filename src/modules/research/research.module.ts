import { Module } from '@nestjs/common'
import { MongooseModule } from '@nestjs/mongoose'
import { MediaModule } from '../media/media.module'
import { ResearchProjectManageController } from './controllers/research-project-manage.controller'
import { ResearchProjectController } from './controllers/research-project.controller'
import { ResearchProject, ResearchProjectSchema } from './schemas/research-project.schema'
import { ResearchProjectService } from './services/research-project.service'

@Module({
  imports: [
    MediaModule,
    MongooseModule.forFeature([{ name: ResearchProject.name, schema: ResearchProjectSchema }])
  ],
  controllers: [ResearchProjectController, ResearchProjectManageController],
  providers: [ResearchProjectService]
})
export class ResearchModule {}

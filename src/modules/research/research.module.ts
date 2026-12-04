import { Module } from '@nestjs/common'
import { MongooseModule } from '@nestjs/mongoose'
import { MediaModule } from '../media/media.module'
import { ResearchProjectManageController } from './controllers/research-project-manage.controller'
import { ResearchProjectController } from './controllers/research-project.controller'
import { ResearchProject, ResearchProjectSchema } from './schemas/research-project.schema'
import { ResearchProjectService } from './services/research-project.service'

import { ApprovalModule } from '../approval/approval.module'

import { MemberModule } from '../member/member.module'

import { ResearchPortalController } from './controllers/research-portal.controller'

import { ResearchPortalService } from './services/research-portal.service'

@Module({
  imports: [
    MemberModule,
    ApprovalModule,
    MediaModule,
    MongooseModule.forFeature([{ name: ResearchProject.name, schema: ResearchProjectSchema }])
  ],
  controllers: [ResearchPortalController, ResearchProjectController, ResearchProjectManageController],
  providers: [ResearchPortalService, ResearchProjectService]
})
export class ResearchModule {}

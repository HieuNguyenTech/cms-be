import { Module } from '@nestjs/common'
import { MongooseModule } from '@nestjs/mongoose'
import { MemberModule } from '../member/member.module'
import { VarietyPortalController } from './controllers/variety-portal.controller'
import { VarietyController } from './controllers/variety.controller'
import { Variety, VarietySchema } from './schemas/variety.schema'
import { VarietyDocumentStorage } from './services/variety-document.storage'
import { VarietyService } from './services/variety.service'

@Module({
  imports: [MongooseModule.forFeature([{ name: Variety.name, schema: VarietySchema }]), MemberModule],
  controllers: [VarietyController, VarietyPortalController],
  providers: [VarietyService, VarietyDocumentStorage]
})
export class VarietyModule {}

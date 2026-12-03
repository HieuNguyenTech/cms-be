import { Module } from '@nestjs/common'
import { MongooseModule } from '@nestjs/mongoose'
import { MediaModule } from '../media/media.module'
import { LegalDocumentController } from './controllers/legal-document.controller'
import { LegalDocument, LegalDocumentSchema } from './schemas/legal-document.schema'
import { LegalDocumentService } from './services/legal-document.service'

@Module({
  imports: [
    MediaModule,
    MongooseModule.forFeature([{ name: LegalDocument.name, schema: LegalDocumentSchema }])
  ],
  controllers: [LegalDocumentController],
  providers: [LegalDocumentService]
})
export class LegalModule {}

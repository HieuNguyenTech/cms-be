import { Module } from '@nestjs/common'
import { MongooseModule } from '@nestjs/mongoose'
import { MemberMediaController } from './controllers/member-media.controller'
import { MediaController } from './controllers/media.controller'
import { MediaService } from './services/media.service'
import { Media, MediaSchema } from './schemas/media.schema'

@Module({
  imports: [MongooseModule.forFeature([{ name: Media.name, schema: MediaSchema }])],
  controllers: [MediaController, MemberMediaController],
  providers: [MediaService],
  exports: [MediaService]
})
export class MediaModule {}

import { Module } from '@nestjs/common'
import { MongooseModule } from '@nestjs/mongoose'
import { PublishingPortalController } from './controllers/publishing-portal.controller'
import { PublishingController } from './controllers/publishing.controller'
import { PublishingSchedule, PublishingScheduleSchema } from './schemas/publishing-schedule.schema'
import { PublishingService } from './services/publishing.service'
import { PublishingWorker } from './services/publishing.worker'

/** Imports no module that has records to publish: they import it and register themselves. */
@Module({
  imports: [MongooseModule.forFeature([{ name: PublishingSchedule.name, schema: PublishingScheduleSchema }])],
  controllers: [PublishingController, PublishingPortalController],
  providers: [PublishingService, PublishingWorker],
  exports: [PublishingService]
})
export class PublishingModule {}

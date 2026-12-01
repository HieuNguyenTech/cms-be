import { Module } from '@nestjs/common'
import { MongooseModule } from '@nestjs/mongoose'
import { MediaModule } from '../media/media.module'
import { MemberModule } from '../member/member.module'
import { EventCategoryController } from './controllers/event-category.controller'
import { EventManageController } from './controllers/event-manage.controller'
import { EventRegistrationController } from './controllers/event-registration.controller'
import { EventController } from './controllers/event.controller'
import { EventCategory, EventCategorySchema } from './schemas/event-category.schema'
import { EventRegistration, EventRegistrationSchema } from './schemas/event-registration.schema'
import { CalendarEvent, CalendarEventSchema } from './schemas/event.schema'
import { EventCategoryService } from './services/event-category.service'
import { EventRegistrationService } from './services/event-registration.service'
import { EventSpeakerService } from './services/event-speaker.service'
import { EventService } from './services/event.service'

@Module({
  imports: [
    MediaModule,
    MemberModule,
    MongooseModule.forFeature([
      { name: EventCategory.name, schema: EventCategorySchema },
      { name: CalendarEvent.name, schema: CalendarEventSchema },
      { name: EventRegistration.name, schema: EventRegistrationSchema }
    ])
  ],
  controllers: [EventCategoryController, EventManageController, EventController, EventRegistrationController],
  providers: [EventCategoryService, EventService, EventSpeakerService, EventRegistrationService]
})
export class EventModule {}

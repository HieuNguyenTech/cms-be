import { Module } from '@nestjs/common'
import { MongooseModule } from '@nestjs/mongoose'
import { MediaModule } from '../media/media.module'
import { MemberModule } from '../member/member.module'
import { EventManageController } from './controllers/event-manage.controller'
import { EventRegistrationListController } from './controllers/event-registration-list.controller'
import { EventRegistrationController } from './controllers/event-registration.controller'
import { EventController } from './controllers/event.controller'
import { EventRegistration, EventRegistrationSchema } from './schemas/event-registration.schema'
import { CalendarEvent, CalendarEventSchema } from './schemas/event.schema'
import { EventRegistrationService } from './services/event-registration.service'
import { EventSpeakerService } from './services/event-speaker.service'
import { EventService } from './services/event.service'

@Module({
  imports: [
    MediaModule,
    MemberModule,
    MongooseModule.forFeature([
      { name: CalendarEvent.name, schema: CalendarEventSchema },
      { name: EventRegistration.name, schema: EventRegistrationSchema }
    ])
  ],
  controllers: [
    EventManageController,
    EventController,
    EventRegistrationController,
    EventRegistrationListController
  ],
  providers: [EventService, EventSpeakerService, EventRegistrationService]
})
export class EventModule {}

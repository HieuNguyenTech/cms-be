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

import { ApprovalModule } from '../approval/approval.module'
import { PublishingModule } from '../publishing/publishing.module'

import { EventPortalController } from './controllers/event-portal.controller'

import { EventPortalService } from './services/event-portal.service'

@Module({
  imports: [
    ApprovalModule,
    PublishingModule,
    MediaModule,
    MemberModule,
    MongooseModule.forFeature([
      { name: CalendarEvent.name, schema: CalendarEventSchema },
      { name: EventRegistration.name, schema: EventRegistrationSchema }
    ])
  ],
  controllers: [
    EventPortalController,
    EventManageController,
    EventController,
    EventRegistrationController,
    EventRegistrationListController
  ],
  providers: [EventPortalService, EventService, EventSpeakerService, EventRegistrationService]
})
export class EventModule {}

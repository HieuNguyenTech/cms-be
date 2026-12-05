import { Module } from '@nestjs/common'
import { MongooseModule } from '@nestjs/mongoose'
import { ApprovalModule } from '../approval/approval.module'
import { BlogPost, BlogPostSchema } from '../blog/schemas/blog-post.schema'
import { Contact, ContactSchema } from '../contact/schemas/contact.schema'
import { CalendarEvent, CalendarEventSchema } from '../event/schemas/event.schema'
import { Member, MemberSchema } from '../member/schemas/member.schema'
import { DashboardController } from './controllers/dashboard.controller'
import { DashboardService } from './services/dashboard.service'

/** Figures across the other modules. It owns no data and only reads. */
@Module({
  imports: [
    ApprovalModule,
    MongooseModule.forFeature([
      { name: Member.name, schema: MemberSchema },
      { name: Contact.name, schema: ContactSchema },
      { name: BlogPost.name, schema: BlogPostSchema },
      { name: CalendarEvent.name, schema: CalendarEventSchema }
    ])
  ],
  controllers: [DashboardController],
  providers: [DashboardService]
})
export class ReportModule {}

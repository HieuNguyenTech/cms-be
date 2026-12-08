import { Injectable, OnModuleInit } from '@nestjs/common'
import { ListQueryDto, Paginated } from '@app/common/pagination/pagination'
import { InjectModel } from '@nestjs/mongoose'
import { Model } from 'mongoose'
import { EventResponse } from '../dto/event.response'
import { ApprovalType } from '../../approval/approval.types'
import { OwnedContent } from '../../approval/owned-content'
import { ApprovalService } from '../../approval/services/approval.service'
import { MemberService } from '../../member/services/member.service'
import { PublishingType } from '../../publishing/publishing.types'
import { PublishingService } from '../../publishing/services/publishing.service'
import { EVENT_PERMISSIONS } from '../event.permissions'
import { CreateOwnEventDto, UpdateOwnEventDto } from '../dto/event-portal.dto'
import { CalendarEvent, CalendarEventDocument, EventStatus } from '../schemas/event.schema'
import { EventService } from './event.service'

/** What a signed-in member writes themselves. */
@Injectable()
export class EventPortalService implements OnModuleInit {
  private owned: OwnedContent<CalendarEvent>

  constructor(
    @InjectModel(CalendarEvent.name) private readonly model: Model<CalendarEvent>,
    private readonly events: EventService,
    private readonly members: MemberService,
    private readonly approvals: ApprovalService,
    private readonly publishing: PublishingService
  ) {}

  onModuleInit() {
    this.publishing.registerOwner(PublishingType.Event, (userId, id) => this.owned.checkApproved(userId, id))
    this.owned = new OwnedContent<CalendarEvent>(this.model, this.members, this.approvals, {
      type: ApprovalType.Event,
      permission: EVENT_PERMISSIONS.Manage,
      name: 'Event',
      title: (event) => event.title.vi || event.title.en || '',
      isApproved: (event) => Boolean(event.approvedAt) || event.status === EventStatus.Published,
      approve: (event) => {
        event.approvedAt = new Date()
      },
      show: (event, isPublished) => {
        // One that the office published has no date yet: without it, hiding would reopen it.
        event.approvedAt ??= new Date()
        event.status = isPublished ? EventStatus.Published : EventStatus.Draft
      },
      view: (event) => EventResponse.fromDetail(event),
      remove: (id) => this.events.delete(id)
    })
  }

  findPage(userId: string, query: ListQueryDto): Promise<Paginated<CalendarEventDocument>> {
    return this.owned.findPage(userId, query, ['title.vi', 'title.en'])
  }

  findOne(userId: string, id: string): Promise<CalendarEventDocument> {
    return this.owned.findOne(userId, id)
  }

  async create(userId: string, dto: CreateOwnEventDto): Promise<CalendarEventDocument> {
    return this.events.create(dto, await this.owned.memberId(userId))
  }

  update(userId: string, id: string, dto: UpdateOwnEventDto): Promise<CalendarEventDocument> {
    return this.owned.change(userId, id, () => this.events.update(id, dto))
  }

  async setVisibility(userId: string, id: string, isPublished: boolean): Promise<CalendarEventDocument> {
    const record = await this.owned.setVisibility(userId, id, isPublished)
    await this.events.statusChangedByHand(id, record.status)
    return record
  }

  delete(userId: string, id: string): Promise<void> {
    return this.owned.delete(userId, id)
  }
}

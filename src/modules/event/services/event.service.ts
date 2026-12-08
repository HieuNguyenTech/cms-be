import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
  OnModuleInit
} from '@nestjs/common'
import { InjectModel } from '@nestjs/mongoose'
import { FilterQuery, Model, Types } from 'mongoose'
import { rejectDuplicate } from '@app/common/database/duplicate-key'
import { paginate } from '@app/common/pagination/paginate'
import { Paginated } from '@app/common/pagination/pagination'
import { MediaService } from '@app/modules/media/services/media.service'
import { CreateEventDto, ManageEventQueryDto, UpdateEventDto } from '../dto/event.dto'
import { EventRegistration } from '../schemas/event-registration.schema'
import { CalendarEvent, CalendarEventDocument, EventStatus } from '../schemas/event.schema'
import { EventSpeakerService } from './event-speaker.service'

import { ApprovalStatus, ApprovalType } from '../../approval/approval.types'
import { ApprovalService } from '../../approval/services/approval.service'
import { PublishingType } from '../../publishing/publishing.types'
import { PublishingService } from '../../publishing/services/publishing.service'
import { EVENT_PERMISSIONS } from '../event.permissions'

const DUPLICATE_SLUG = 'An event with this slug already exists'
const HAS_REGISTRATIONS = 'This event still has registrations'

@Injectable()
export class EventService implements OnModuleInit {
  constructor(
    @InjectModel(CalendarEvent.name) private readonly eventModel: Model<CalendarEvent>,
    @InjectModel(EventRegistration.name) private readonly registrationModel: Model<EventRegistration>,
    private readonly approvals: ApprovalService,
    private readonly mediaService: MediaService,
    private readonly speakerService: EventSpeakerService,
    private readonly publishing: PublishingService
  ) {}

  async onModuleInit() {
    await this.eventModel.init() // make sure unique indexes exist before the first write
    this.publishing.register({
      type: PublishingType.Event,
      permission: EVENT_PERMISSIONS.Manage,
      title: async (id) => {
        const { title } = await this.findById(id)
        return title.vi || title.en || ''
      },
      publish: async (id) => {
        await this.update(id, { status: EventStatus.Published }, { scheduled: true })
      }
    })
  }

  /** By start time, in the given order. The content is not loaded. */
  findPage(query: ManageEventQueryDto, order: 1 | -1): Promise<Paginated<CalendarEventDocument>> {
    const { status, from, to } = query
    const filter: FilterQuery<CalendarEvent> = {}
    if (status) filter.status = status
    if (from) filter.endAt = { $gte: new Date(from) }
    if (to) filter.startAt = { $lte: new Date(to) }
    return paginate(this.eventModel, query, {
      filter,
      searchFields: ['title.vi', 'title.en', 'description.vi', 'description.en'],
      sort: { startAt: order },
      select: '-content'
    })
  }

  findById(id: string): Promise<CalendarEventDocument> {
    return this.findOne({ _id: id })
  }

  findPublishedById(id: string): Promise<CalendarEventDocument> {
    return this.findOne({ _id: id, status: EventStatus.Published })
  }

  findPublishedBySlug(lang: 'vi' | 'en', slug: string): Promise<CalendarEventDocument> {
    return this.findOne({ [`slug.${lang}`]: slug, status: EventStatus.Published })
  }

  /** `memberId` is given for an event that a member writes. */
  async create(dto: CreateEventDto, memberId?: Types.ObjectId): Promise<CalendarEventDocument> {
    this.checkPeriod(new Date(dto.startAt), new Date(dto.endAt))
    const speakers = await this.speakerService.resolve(dto.speakers ?? [])
    return rejectDuplicate(this.eventModel.create({ ...dto, speakers, memberId }), DUPLICATE_SLUG)
  }

  /** `scheduled` when the publishing worker makes the change. */
  async update(id: string, dto: UpdateEventDto, { scheduled = false } = {}): Promise<CalendarEventDocument> {
    const event = await this.findById(id)
    const previousStatus = event.status
    const previousImage = event.coverImageUrl
    const { speakers, ...fields } = dto
    if (speakers) event.set('speakers', await this.speakerService.resolve(speakers, event.speakers))
    event.set(fields)
    this.checkPeriod(event.startAt, event.endAt)
    const saved = await rejectDuplicate(event.save(), DUPLICATE_SLUG)
    // Members cannot upload: an address they typed must never delete a file of the office.
    if (!saved.memberId) await this.removeUnusedImage(previousImage)
    if (dto.status === EventStatus.Published) {
      await this.approvals.settle(ApprovalType.Event, id, ApprovalStatus.Approved)
    }
    if (!scheduled && dto.status && dto.status !== previousStatus)
      await this.statusChangedByHand(id, dto.status)
    return saved
  }

  /** An event with registrations is kept, so that none is lost by accident. */
  async delete(id: string): Promise<void> {
    const event = await this.findById(id)
    if (await this.registrationModel.exists({ eventId: event._id })) {
      throw new ConflictException(HAS_REGISTRATIONS)
    }
    // The count also covers a registration that is being saved right now.
    const { deletedCount } = await this.eventModel.deleteOne({ _id: event._id, registeredCount: 0 })
    if (!deletedCount) throw new ConflictException(HAS_REGISTRATIONS)
    if (!event.memberId) await this.removeUnusedImage(event.coverImageUrl)
    await this.approvals.discard(ApprovalType.Event, id)
    await this.publishing.discard(PublishingType.Event, id)
  }

  /** Published by hand: the planned publishing is no longer needed. */
  async statusChangedByHand(id: string, status: EventStatus): Promise<void> {
    if (status === EventStatus.Published) await this.publishing.discard(PublishingType.Event, id)
  }

  private async findOne(filter: FilterQuery<CalendarEvent>): Promise<CalendarEventDocument> {
    const event = await this.eventModel.findOne(filter).exec()
    if (!event) throw new NotFoundException('Event not found')
    return event
  }

  private checkPeriod(startAt: Date, endAt: Date): void {
    if (endAt < startAt) throw new BadRequestException('An event cannot end before it starts')
  }

  /** Deletes an uploaded file that no event uses any more. */
  private async removeUnusedImage(url: string): Promise<void> {
    if (url && !(await this.eventModel.exists({ coverImageUrl: url }))) {
      await this.mediaService.removeByUrl(url)
    }
  }
}

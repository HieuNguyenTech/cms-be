import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
  OnModuleInit
} from '@nestjs/common'
import { InjectModel } from '@nestjs/mongoose'
import { FilterQuery, Model } from 'mongoose'
import { rejectDuplicate } from '@app/common/database/duplicate-key'
import { paginate } from '@app/common/pagination/paginate'
import { Paginated } from '@app/common/pagination/pagination'
import { MediaService } from '@app/modules/media/services/media.service'
import { CreateEventDto, ManageEventQueryDto, UpdateEventDto } from '../dto/event.dto'
import { EventCategory, EventCategoryDocument } from '../schemas/event-category.schema'
import { EventRegistration } from '../schemas/event-registration.schema'
import { CalendarEvent, CalendarEventDocument, EventStatus } from '../schemas/event.schema'
import { EventSpeakerService } from './event-speaker.service'

const DUPLICATE_SLUG = 'An event with this slug already exists'
const HAS_REGISTRATIONS = 'This event still has registrations'

export interface EventDetail {
  event: CalendarEventDocument
  category: EventCategoryDocument | null
}

@Injectable()
export class EventService implements OnModuleInit {
  constructor(
    @InjectModel(CalendarEvent.name) private readonly eventModel: Model<CalendarEvent>,
    @InjectModel(EventCategory.name) private readonly categoryModel: Model<EventCategory>,
    @InjectModel(EventRegistration.name) private readonly registrationModel: Model<EventRegistration>,
    private readonly mediaService: MediaService,
    private readonly speakerService: EventSpeakerService
  ) {}

  async onModuleInit() {
    await this.eventModel.init() // make sure unique indexes exist before the first write
  }

  /** By start time, in the given order. The content is not loaded. */
  findPage(query: ManageEventQueryDto, order: 1 | -1): Promise<Paginated<CalendarEventDocument>> {
    const { categoryId, status, from, to } = query
    const filter: FilterQuery<CalendarEvent> = {}
    if (status) filter.status = status
    if (categoryId) filter.categoryId = categoryId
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

  async detail(event: CalendarEventDocument): Promise<EventDetail> {
    return { event, category: await this.categoryModel.findById(event.categoryId).exec() }
  }

  async create(dto: CreateEventDto): Promise<CalendarEventDocument> {
    await this.checkCategory(dto.categoryId)
    this.checkPeriod(new Date(dto.startAt), new Date(dto.endAt))
    const speakers = await this.speakerService.resolve(dto.speakers ?? [])
    return rejectDuplicate(this.eventModel.create({ ...dto, speakers }), DUPLICATE_SLUG)
  }

  async update(id: string, dto: UpdateEventDto): Promise<CalendarEventDocument> {
    const event = await this.findById(id)
    if (dto.categoryId) await this.checkCategory(dto.categoryId)
    const previousImage = event.coverImageUrl
    const { speakers, ...fields } = dto
    if (speakers) event.set('speakers', await this.speakerService.resolve(speakers, event.speakers))
    event.set(fields)
    this.checkPeriod(event.startAt, event.endAt)
    const saved = await rejectDuplicate(event.save(), DUPLICATE_SLUG)
    await this.removeUnusedImage(previousImage)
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
    await this.removeUnusedImage(event.coverImageUrl)
  }

  private async findOne(filter: FilterQuery<CalendarEvent>): Promise<CalendarEventDocument> {
    const event = await this.eventModel.findOne(filter).exec()
    if (!event) throw new NotFoundException('Event not found')
    return event
  }

  private async checkCategory(categoryId: string): Promise<void> {
    if (!(await this.categoryModel.exists({ _id: categoryId }))) {
      throw new BadRequestException('Event category not found')
    }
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

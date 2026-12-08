import { ConflictException, Injectable, Logger, NotFoundException, OnModuleInit } from '@nestjs/common'
import { InjectModel } from '@nestjs/mongoose'
import { FilterQuery, Model, Types } from 'mongoose'
import { rejectDuplicate } from '@app/common/database/duplicate-key'
import { paginate, withSearch } from '@app/common/pagination/paginate'
import { ListQueryDto, Paginated } from '@app/common/pagination/pagination'
import { MailService } from '@app/core/mail/mail.service'
import {
  AllRegistrationsQueryDto,
  CreateEventRegistrationDto,
  EventRegistrationQueryDto,
  RegistrationExportQueryDto,
  UpdateEventRegistrationDto
} from '../dto/event-registration.dto'
import { registrationClosesAt } from '../event.rules'
import {
  EventRegistration,
  EventRegistrationDocument,
  RegistrationStatus
} from '../schemas/event-registration.schema'
import { CalendarEvent, CalendarEventDocument, EventStatus } from '../schemas/event.schema'

const DUPLICATE_EMAIL = 'This email is already registered for the event'
const NOT_ENOUGH_SEATS = 'There are not enough seats left'
const CLOSED = 'Registration for this event is closed'

const REGISTRATION_SEARCH = ['name', 'organization', 'email'] as const
/** Only what a row of the list shows of the event. */
const EVENT_OF_REGISTRATION = { path: 'eventId', select: 'title startAt' }
const MAX_EXPORT = 10000

/** A registration whose `eventId` is replaced by its event; `null` once the event is deleted. */
export type RegistrationWithEvent = Omit<EventRegistrationDocument, 'eventId'> & {
  eventId: Pick<CalendarEventDocument, 'id' | 'title' | 'startAt'> | null
}

function allFilter({ eventId, status }: { eventId?: string; status?: RegistrationStatus }) {
  const filter: FilterQuery<EventRegistration> = {}
  if (eventId) filter.eventId = eventId
  if (status) filter.status = status
  return filter
}

const vietnamTime = new Intl.DateTimeFormat('vi-VN', {
  timeZone: 'Asia/Ho_Chi_Minh',
  dateStyle: 'full',
  timeStyle: 'short'
})

@Injectable()
export class EventRegistrationService implements OnModuleInit {
  private readonly logger = new Logger(EventRegistrationService.name)

  constructor(
    @InjectModel(EventRegistration.name) private readonly registrationModel: Model<EventRegistration>,
    @InjectModel(CalendarEvent.name) private readonly eventModel: Model<CalendarEvent>,
    private readonly mailService: MailService
  ) {}

  async onModuleInit() {
    await this.registrationModel.init() // make sure unique indexes exist before the first write
  }

  /** The public form. */
  async register(eventId: string, dto: CreateEventRegistrationDto): Promise<EventRegistrationDocument> {
    const event = await this.eventModel.findOne({ _id: eventId, status: EventStatus.Published }).exec()
    if (!event) throw new NotFoundException('Event not found')
    const closesAt = registrationClosesAt(event.startAt, event.registrationDeadline)
    if (!event.registrationEnabled || new Date() >= closesAt) throw new ConflictException(CLOSED)

    const attendees = dto.attendees ?? 1
    await this.reserve(event._id, attendees)
    let registration: EventRegistrationDocument
    try {
      registration = await rejectDuplicate(
        this.registrationModel.create({ ...dto, attendees, eventId: event._id }),
        DUPLICATE_EMAIL
      )
    } catch (error) {
      await this.release(event._id, attendees)
      throw error
    }
    await this.confirm(event, registration)
    return registration
  }

  /** Newest first. */
  async findPage(
    eventId: string,
    query: EventRegistrationQueryDto
  ): Promise<Paginated<EventRegistrationDocument>> {
    if (!(await this.eventModel.exists({ _id: eventId }))) throw new NotFoundException('Event not found')
    const filter: FilterQuery<EventRegistration> = { eventId }
    if (query.status) filter.status = query.status
    return paginate(this.registrationModel, query, {
      filter,
      searchFields: REGISTRATION_SEARCH,
      sort: { createdAt: -1 }
    })
  }

  /** Every registration, newest first, with its event. */
  async findAll(query: AllRegistrationsQueryDto): Promise<Paginated<RegistrationWithEvent>> {
    const page = await paginate(this.registrationModel, query, {
      filter: allFilter(query),
      searchFields: REGISTRATION_SEARCH,
      sort: { createdAt: -1 }
    })
    const items = await this.registrationModel.populate(page.items, EVENT_OF_REGISTRATION)
    return new Paginated(items as unknown as RegistrationWithEvent[], page.total, page.page, page.limit)
  }

  /** The registrations that match the list filters, unpaged, for a spreadsheet. */
  async findForExport(query: RegistrationExportQueryDto): Promise<RegistrationWithEvent[]> {
    const where = withSearch(allFilter(query), query.search, REGISTRATION_SEARCH)
    const items = await this.registrationModel
      .find(where)
      .sort({ createdAt: -1, _id: -1 })
      .limit(MAX_EXPORT)
      .populate(EVENT_OF_REGISTRATION)
      .exec()
    return items as unknown as RegistrationWithEvent[]
  }

  /** The events to follow registrations of, latest first. */
  findEvents(query: ListQueryDto): Promise<Paginated<CalendarEventDocument>> {
    return paginate(this.eventModel, query, {
      searchFields: ['title.vi', 'title.en'],
      sort: { startAt: -1 },
      select: '-content'
    })
  }

  /** Cancelling frees the seats. Restoring takes them again, even after the deadline. */
  async update(
    eventId: string,
    id: string,
    { status }: UpdateEventRegistrationDto
  ): Promise<EventRegistrationDocument> {
    const registration = await this.findById(eventId, id)
    if (registration.status === status) return registration

    const { eventId: event, attendees } = registration
    // Matches only while the status is unchanged, so that seats are never counted twice.
    const change = () =>
      this.registrationModel
        .findOneAndUpdate({ _id: id, status: registration.status }, { status }, { new: true })
        .exec()

    if (status === RegistrationStatus.Cancelled) {
      const cancelled = await change()
      if (cancelled) await this.release(event, attendees)
      return cancelled ?? this.findById(eventId, id)
    }

    await this.reserve(event, attendees, false)
    let restored: EventRegistrationDocument | null = null
    try {
      restored = await rejectDuplicate(change(), DUPLICATE_EMAIL)
    } finally {
      if (!restored) await this.release(event, attendees)
    }
    return restored ?? this.findById(eventId, id)
  }

  async delete(eventId: string, id: string): Promise<void> {
    const deleted = await this.registrationModel.findOneAndDelete({ _id: id, eventId }).exec()
    if (!deleted) throw new NotFoundException('Registration not found')
    if (deleted.status === RegistrationStatus.Registered) {
      await this.release(deleted.eventId, deleted.attendees)
    }
  }

  private async findById(eventId: string, id: string): Promise<EventRegistrationDocument> {
    const registration = await this.registrationModel.findOne({ _id: id, eventId }).exec()
    if (!registration) throw new NotFoundException('Registration not found')
    return registration
  }

  /**
   * Takes seats in one atomic update, so that requests arriving together cannot exceed the capacity.
   * The public form also needs the event to still accept registrations.
   */
  private async reserve(eventId: Types.ObjectId, seats: number, fromForm = true): Promise<void> {
    const filter: FilterQuery<CalendarEvent> = {
      _id: eventId,
      $or: [{ capacity: null }, { $expr: { $lte: [{ $add: ['$registeredCount', seats] }, '$capacity'] } }]
    }
    if (fromForm) Object.assign(filter, { status: EventStatus.Published, registrationEnabled: true })
    const { matchedCount } = await this.eventModel.updateOne(
      filter,
      { $inc: { registeredCount: seats } },
      { timestamps: false }
    )
    if (!matchedCount) throw new ConflictException(NOT_ENOUGH_SEATS)
  }

  private async release(eventId: Types.ObjectId, seats: number): Promise<void> {
    await this.eventModel.updateOne(
      { _id: eventId },
      { $inc: { registeredCount: -seats } },
      { timestamps: false }
    )
  }

  /**
   * Mails a confirmation if a mail server is set up. The registration stands even if it fails.
   * Nothing typed in the form is quoted: anyone can enter somebody else's address.
   */
  private async confirm(event: CalendarEventDocument, registration: EventRegistrationDocument) {
    try {
      if (!(await this.mailService.isConfigured())) return
      const location = [event.venue.vi, event.city.vi].filter(Boolean).join(', ')
      await this.mailService.send({
        to: registration.email,
        subject: `Xác nhận đăng ký tham dự: ${event.title.vi}`,
        text: [
          'Kính gửi Quý đại biểu,',
          '',
          'Chúng tôi đã nhận được đăng ký tham dự sự kiện:',
          '',
          `Sự kiện: ${event.title.vi}`,
          `Thời gian: ${vietnamTime.format(event.startAt)}`,
          ...(location ? [`Địa điểm: ${location}`] : []),
          `Số người tham dự: ${registration.attendees}`,
          '',
          'Văn phòng Hiệp hội'
        ].join('\n')
      })
    } catch (error) {
      this.logger.error(`Cannot confirm registration ${registration.id}: ${String(error)}`)
    }
  }
}

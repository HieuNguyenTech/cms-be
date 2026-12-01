import { LocalizedText } from '../../association/schemas/localized-text.schema'
import { ApplicantType } from '../../member/schemas/member.schema'
import { registrationClosesAt } from '../event.rules'
import { EventCategoryDocument } from '../schemas/event-category.schema'
import { CalendarEventDocument, EventStatus, Speaker } from '../schemas/event.schema'
import { EventCategoryResponse } from './event-category.response'

const localized = ({ vi, en }: LocalizedText): LocalizedText => ({ vi, en })

const remainingSeats = ({ capacity, registeredCount }: CalendarEventDocument): number | null =>
  capacity == null ? null : Math.max(capacity - registeredCount, 0)

/** Whether the form accepts a registration now. */
const isRegistrationOpen = (event: CalendarEventDocument): boolean =>
  event.status === EventStatus.Published &&
  event.registrationEnabled &&
  new Date() < registrationClosesAt(event.startAt, event.registrationDeadline) &&
  remainingSeats(event) !== 0

/** An event in a list or calendar: what a card needs, without the content. */
export class EventSummaryResponse {
  id: string
  categoryId: string
  status: EventStatus
  title: LocalizedText
  slug: LocalizedText
  description: LocalizedText
  coverImageUrl: string
  startAt: Date
  endAt: Date
  venue: LocalizedText
  city: LocalizedText
  registrationOpen: boolean
  createdAt: Date
  updatedAt: Date

  static from(event: CalendarEventDocument): EventSummaryResponse {
    return {
      id: event.id as string,
      categoryId: event.categoryId.toString(),
      status: event.status,
      title: localized(event.title),
      slug: localized(event.slug),
      description: localized(event.description),
      coverImageUrl: event.coverImageUrl,
      startAt: event.startAt,
      endAt: event.endAt,
      venue: localized(event.venue),
      city: localized(event.city),
      registrationOpen: isRegistrationOpen(event),
      createdAt: event.createdAt,
      updatedAt: event.updatedAt
    }
  }
}

export class SpeakerResponse {
  memberId: string
  name: string
  organization: LocalizedText

  static from({ memberId, name, organization }: Speaker): SpeakerResponse {
    return { memberId: memberId.toString(), name, organization: localized(organization) }
  }
}

/** A member that can be added as a speaker, with what the speaker would show. */
export class SpeakerOptionResponse extends SpeakerResponse {
  applicantType: ApplicantType

  static fromOption(option: Speaker & { applicantType: ApplicantType }): SpeakerOptionResponse {
    return { ...SpeakerResponse.from(option), applicantType: option.applicantType }
  }
}

/** A single event, with its category filled in. */
export class EventResponse extends EventSummaryResponse {
  category: EventCategoryResponse | null
  content: LocalizedText
  organizer: LocalizedText
  fee: LocalizedText
  agenda: { time: string; title: LocalizedText }[]
  speakers: SpeakerResponse[]
  registrationEnabled: boolean
  registrationNote: LocalizedText
  registrationDeadline: string
  capacity: number | null
  remainingSeats: number | null

  static fromDetail(detail: {
    event: CalendarEventDocument
    category: EventCategoryDocument | null
  }): EventResponse {
    const { event, category } = detail
    return {
      ...EventSummaryResponse.from(event),
      category: category && EventCategoryResponse.from(category),
      content: localized(event.content),
      organizer: localized(event.organizer),
      fee: localized(event.fee),
      agenda: event.agenda.map(({ time, title }) => ({ time, title: localized(title) })),
      speakers: event.speakers.map((speaker) => SpeakerResponse.from(speaker)),
      registrationEnabled: event.registrationEnabled,
      registrationNote: localized(event.registrationNote),
      registrationDeadline: event.registrationDeadline,
      capacity: event.capacity,
      remainingSeats: remainingSeats(event)
    }
  }
}

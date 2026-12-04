import { LocalizedText } from '../../association/schemas/localized-text.schema'
import { ApplicantType } from '../../member/schemas/member.schema'
import { registrationClosesAt } from '../event.rules'
import { CalendarEventDocument, EventStatus, Speaker } from '../schemas/event.schema'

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
  /** Set once the request of its member was approved. */
  approvedAt?: Date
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
      approvedAt: event.approvedAt,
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

/** An event in the list of registrations: how many seats are taken, without the rest. */
export class RegistrationEventResponse {
  id: string
  status: EventStatus
  title: LocalizedText
  startAt: Date
  endAt: Date
  /** `null` means no limit. */
  capacity: number | null
  /** Seats taken by the registrations that are not cancelled. */
  registeredCount: number
  registrationOpen: boolean

  static from(event: CalendarEventDocument): RegistrationEventResponse {
    return {
      id: event.id as string,
      status: event.status,
      title: localized(event.title),
      startAt: event.startAt,
      endAt: event.endAt,
      capacity: event.capacity,
      registeredCount: event.registeredCount,
      registrationOpen: isRegistrationOpen(event)
    }
  }
}

export class SpeakerResponse {
  memberId?: string
  name: string
  organization: LocalizedText
  avatarUrl?: string

  static from({ memberId, name, organization, avatarUrl }: Speaker): SpeakerResponse {
    return {
      ...(memberId && { memberId: memberId.toString() }),
      name,
      organization: localized(organization),
      ...(avatarUrl && { avatarUrl })
    }
  }
}

/** A member that can be added as a speaker, with what the speaker would show. */
export class SpeakerOptionResponse extends SpeakerResponse {
  applicantType: ApplicantType

  static fromOption(option: Speaker & { applicantType: ApplicantType }): SpeakerOptionResponse {
    return { ...SpeakerResponse.from(option), applicantType: option.applicantType }
  }
}

/** A single event. */
export class EventResponse extends EventSummaryResponse {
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

  static fromDetail(event: CalendarEventDocument): EventResponse {
    return {
      ...EventSummaryResponse.from(event),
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

import { EventRegistrationDocument, RegistrationStatus } from '../schemas/event-registration.schema'
import { LocalizedText } from '../../association/schemas/localized-text.schema'
import type { RegistrationWithEvent } from '../services/event-registration.service'

export class EventRegistrationResponse {
  id: string
  eventId: string
  name: string
  organization: string
  email: string
  attendees: number
  status: RegistrationStatus
  createdAt: Date

  static from(registration: EventRegistrationDocument): EventRegistrationResponse {
    return {
      id: registration.id as string,
      eventId: registration.eventId.toString(),
      name: registration.name,
      organization: registration.organization,
      email: registration.email,
      attendees: registration.attendees,
      status: registration.status,
      createdAt: registration.createdAt
    }
  }
}

/** A registration in the list of every event, with the event it is for. */
export class RegistrationWithEventResponse extends EventRegistrationResponse {
  /** `null` once the event is deleted. */
  event: { id: string; title: LocalizedText; startAt: Date } | null

  static fromWithEvent(registration: RegistrationWithEvent): RegistrationWithEventResponse {
    const event = registration.eventId
    return {
      id: registration.id as string,
      eventId: event?.id ?? '',
      name: registration.name,
      organization: registration.organization,
      email: registration.email,
      attendees: registration.attendees,
      status: registration.status,
      createdAt: registration.createdAt,
      event: event
        ? {
            id: event.id as string,
            title: { vi: event.title.vi, en: event.title.en },
            startAt: event.startAt
          }
        : null
    }
  }
}

import { EventRegistrationDocument, RegistrationStatus } from '../schemas/event-registration.schema'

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

import { ContactDocument, ContactReply, ContactStatus } from '../schemas/contact.schema'

export class ContactResponse {
  id: string
  name: string
  email: string
  phone?: string
  company?: string
  subject: string
  message: string
  status: ContactStatus
  note?: string
  replies: ContactReply[]
  createdAt: Date
  updatedAt: Date

  static from(contact: ContactDocument): ContactResponse {
    return {
      id: contact.id,
      name: contact.name,
      email: contact.email,
      phone: contact.phone,
      company: contact.company,
      subject: contact.subject,
      message: contact.message,
      status: contact.status,
      note: contact.note,
      replies: contact.replies.map(({ subject, message, sentBy, sentAt }) => ({
        subject,
        message,
        sentBy,
        sentAt
      })),
      createdAt: contact.createdAt,
      updatedAt: contact.updatedAt
    }
  }
}

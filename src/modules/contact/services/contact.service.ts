import { BadGatewayException, ConflictException, Injectable, Logger, NotFoundException } from '@nestjs/common'
import { InjectModel } from '@nestjs/mongoose'
import { Model } from 'mongoose'
import { AuthUser } from '@app/common/auth/auth-user'
import { paginate } from '@app/common/pagination/paginate'
import { Paginated } from '@app/common/pagination/pagination'
import { MailService } from '@app/core/mail/mail.service'
import { ContactQueryDto, CreateContactDto, ReplyContactDto, UpdateContactDto } from '../dto/contact.dto'
import { Contact, ContactDocument } from '../schemas/contact.schema'

@Injectable()
export class ContactService {
  private readonly logger = new Logger(ContactService.name)

  constructor(
    @InjectModel(Contact.name) private readonly contactModel: Model<Contact>,
    private readonly mailService: MailService
  ) {}

  /** Newest first. */
  findPage(query: ContactQueryDto): Promise<Paginated<ContactDocument>> {
    return paginate(this.contactModel, query, {
      filter: query.status ? { status: query.status } : {},
      searchFields: ['name', 'email', 'phone', 'company', 'subject'],
      sort: { createdAt: -1 }
    })
  }

  create(dto: CreateContactDto): Promise<ContactDocument> {
    return this.contactModel.create(dto)
  }

  async findById(id: string): Promise<ContactDocument> {
    const contact = await this.contactModel.findById(id).exec()
    if (!contact) throw new NotFoundException('Contact request not found')
    return contact
  }

  async update(id: string, dto: UpdateContactDto): Promise<ContactDocument> {
    const contact = await this.findById(id)
    contact.set(dto)
    return contact.save()
  }

  /** Mails the sender of the request. A reply is recorded only once the mail server took it. */
  async reply(id: string, dto: ReplyContactDto, sender: AuthUser): Promise<ContactDocument> {
    const { email } = await this.findById(id)
    if (!(await this.mailService.isConfigured())) {
      throw new ConflictException('No mail server is configured')
    }

    const { subject, message, status } = dto
    try {
      await this.mailService.send({ to: email, subject, text: message })
    } catch (error) {
      this.logger.error(`Cannot reply to contact request ${id}: ${String(error)}`)
      throw new BadGatewayException('The mail server did not accept the message')
    }

    // One update, so that two replies sent at once are both kept.
    const reply = { subject, message, sentBy: sender.name, sentAt: new Date() }
    const contact = await this.contactModel
      .findByIdAndUpdate(
        id,
        { $push: { replies: reply }, ...(status && { $set: { status } }) },
        { new: true }
      )
      .exec()
    if (!contact) throw new NotFoundException('Contact request not found')
    return contact
  }

  async delete(id: string): Promise<void> {
    const result = await this.contactModel.deleteOne({ _id: id }).exec()
    if (!result.deletedCount) throw new NotFoundException('Contact request not found')
  }
}

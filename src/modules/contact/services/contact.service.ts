import { Injectable, NotFoundException } from '@nestjs/common'
import { InjectModel } from '@nestjs/mongoose'
import { Model } from 'mongoose'
import { paginate } from '@app/common/pagination/paginate'
import { Paginated } from '@app/common/pagination/pagination'
import { ContactQueryDto, CreateContactDto, UpdateContactDto } from '../dto/contact.dto'
import { Contact, ContactDocument } from '../schemas/contact.schema'

@Injectable()
export class ContactService {
  constructor(@InjectModel(Contact.name) private readonly contactModel: Model<Contact>) {}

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

  async delete(id: string): Promise<void> {
    const result = await this.contactModel.deleteOne({ _id: id }).exec()
    if (!result.deletedCount) throw new NotFoundException('Contact request not found')
  }
}

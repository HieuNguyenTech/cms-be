import { ConflictException, Injectable, NotFoundException, OnModuleInit } from '@nestjs/common'
import { InjectModel } from '@nestjs/mongoose'
import { Model } from 'mongoose'
import { rejectDuplicate } from '@app/common/database/duplicate-key'
import { CreateEventCategoryDto, UpdateEventCategoryDto } from '../dto/event-category.dto'
import { EventCategory, EventCategoryDocument } from '../schemas/event-category.schema'
import { CalendarEvent } from '../schemas/event.schema'

const DUPLICATE_SLUG = 'A category with this slug already exists'

@Injectable()
export class EventCategoryService implements OnModuleInit {
  constructor(
    @InjectModel(EventCategory.name) private readonly categoryModel: Model<EventCategory>,
    @InjectModel(CalendarEvent.name) private readonly eventModel: Model<CalendarEvent>
  ) {}

  async onModuleInit() {
    await this.categoryModel.init() // make sure unique indexes exist before the first write
  }

  findAll(): Promise<EventCategoryDocument[]> {
    return this.categoryModel.find().sort({ order: 1, createdAt: 1, _id: 1 }).exec()
  }

  async findById(id: string): Promise<EventCategoryDocument> {
    const category = await this.categoryModel.findById(id).exec()
    if (!category) throw new NotFoundException('Event category not found')
    return category
  }

  create(dto: CreateEventCategoryDto): Promise<EventCategoryDocument> {
    return rejectDuplicate(this.categoryModel.create(dto), DUPLICATE_SLUG)
  }

  async update(id: string, dto: UpdateEventCategoryDto): Promise<EventCategoryDocument> {
    const category = await this.findById(id)
    category.set(dto)
    return rejectDuplicate(category.save(), DUPLICATE_SLUG)
  }

  async delete(id: string): Promise<void> {
    const category = await this.findById(id)
    if (await this.eventModel.exists({ categoryId: category._id })) {
      throw new ConflictException('This category still has events')
    }
    await category.deleteOne()
  }
}

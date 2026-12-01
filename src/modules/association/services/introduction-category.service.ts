import { Injectable, NotFoundException, OnModuleInit } from '@nestjs/common'
import { InjectModel } from '@nestjs/mongoose'
import { Model } from 'mongoose'
import { rejectDuplicate } from '@app/common/database/duplicate-key'
import { MediaService } from '@app/modules/media/services/media.service'
import {
  CreateIntroductionCategoryDto,
  UpdateIntroductionCategoryDto
} from '../dto/introduction-category.dto'
import { IntroductionCategory, IntroductionCategoryDocument } from '../schemas/introduction-category.schema'

const DUPLICATE_SLUG = 'A category with this slug already exists'

@Injectable()
export class IntroductionCategoryService implements OnModuleInit {
  constructor(
    @InjectModel(IntroductionCategory.name) private readonly categoryModel: Model<IntroductionCategory>,
    private readonly mediaService: MediaService
  ) {}

  async onModuleInit() {
    await this.categoryModel.init() // make sure unique indexes exist before the first write
  }

  findAll(): Promise<IntroductionCategoryDocument[]> {
    return this.categoryModel.find().sort({ order: 1, createdAt: 1, _id: 1 }).exec()
  }

  async findById(id: string): Promise<IntroductionCategoryDocument> {
    const category = await this.categoryModel.findById(id).exec()
    if (!category) throw new NotFoundException('Introduction category not found')
    return category
  }

  create(dto: CreateIntroductionCategoryDto): Promise<IntroductionCategoryDocument> {
    return rejectDuplicate(this.categoryModel.create(dto), DUPLICATE_SLUG)
  }

  async update(id: string, dto: UpdateIntroductionCategoryDto): Promise<IntroductionCategoryDocument> {
    const category = await this.findById(id)
    const previousCover = category.coverImageUrl
    category.set(dto)
    // Moving a page in the menu is not an update of the page.
    const timestamps = category.modifiedPaths().some((path) => path !== 'order')
    const saved = await rejectDuplicate(category.save({ timestamps }), DUPLICATE_SLUG)
    if (previousCover && previousCover !== saved.coverImageUrl) {
      await this.mediaService.removeByUrl(previousCover)
    }
    return saved
  }

  async delete(id: string): Promise<void> {
    const category = await this.findById(id)
    await category.deleteOne()
    await this.mediaService.removeByUrl(category.coverImageUrl)
  }
}

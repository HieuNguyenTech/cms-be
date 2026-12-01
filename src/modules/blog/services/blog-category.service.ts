import { ConflictException, Injectable, NotFoundException, OnModuleInit } from '@nestjs/common'
import { InjectModel } from '@nestjs/mongoose'
import { Model } from 'mongoose'
import { rejectDuplicate } from '@app/common/database/duplicate-key'
import { CreateBlogCategoryDto, UpdateBlogCategoryDto } from '../dto/blog-category.dto'
import { BlogCategory, BlogCategoryDocument } from '../schemas/blog-category.schema'
import { BlogPost } from '../schemas/blog-post.schema'

const DUPLICATE_SLUG = 'A category with this slug already exists'

@Injectable()
export class BlogCategoryService implements OnModuleInit {
  constructor(
    @InjectModel(BlogCategory.name) private readonly categoryModel: Model<BlogCategory>,
    @InjectModel(BlogPost.name) private readonly postModel: Model<BlogPost>
  ) {}

  async onModuleInit() {
    await this.categoryModel.init() // make sure unique indexes exist before the first write
  }

  findAll(): Promise<BlogCategoryDocument[]> {
    return this.categoryModel.find().sort({ order: 1, createdAt: 1, _id: 1 }).exec()
  }

  async findById(id: string): Promise<BlogCategoryDocument> {
    const category = await this.categoryModel.findById(id).exec()
    if (!category) throw new NotFoundException('Blog category not found')
    return category
  }

  create(dto: CreateBlogCategoryDto): Promise<BlogCategoryDocument> {
    return rejectDuplicate(this.categoryModel.create(dto), DUPLICATE_SLUG)
  }

  async update(id: string, dto: UpdateBlogCategoryDto): Promise<BlogCategoryDocument> {
    const category = await this.findById(id)
    category.set(dto)
    return rejectDuplicate(category.save(), DUPLICATE_SLUG)
  }

  async delete(id: string): Promise<void> {
    const category = await this.findById(id)
    if (await this.postModel.exists({ categoryId: category._id })) {
      throw new ConflictException('This category still has posts')
    }
    await category.deleteOne()
  }
}

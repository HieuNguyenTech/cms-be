import { ConflictException, Injectable, Logger, NotFoundException, OnModuleInit } from '@nestjs/common'
import { InjectModel } from '@nestjs/mongoose'
import { Model } from 'mongoose'
import { paginate } from '@app/common/pagination/paginate'
import { ListQueryDto, Paginated } from '@app/common/pagination/pagination'
import { rejectDuplicate } from '@app/common/database/duplicate-key'
import { CreateBlogCategoryDto, UpdateBlogCategoryDto } from '../dto/blog-category.dto'
import { BlogCategory, BlogCategoryDocument, SYSTEM_CATEGORIES } from '../schemas/blog-category.schema'
import { BlogPost } from '../schemas/blog-post.schema'

const DUPLICATE_SLUG = 'A category with this slug already exists'

@Injectable()
export class BlogCategoryService implements OnModuleInit {
  private readonly logger = new Logger(BlogCategoryService.name)

  constructor(
    @InjectModel(BlogCategory.name) private readonly categoryModel: Model<BlogCategory>,
    @InjectModel(BlogPost.name) private readonly postModel: Model<BlogPost>
  ) {}

  async onModuleInit() {
    await this.categoryModel.init() // make sure unique indexes exist before the first write
    for (const category of SYSTEM_CATEGORIES) await this.ensureSystemCategory(category)
  }

  findAll(): Promise<BlogCategoryDocument[]> {
    return this.categoryModel.find().sort({ order: 1, createdAt: 1, _id: 1 }).exec()
  }

  /** One page of the dashboard table, in display order. */
  search(query: ListQueryDto): Promise<Paginated<BlogCategoryDocument>> {
    return paginate(this.categoryModel, query, {
      searchFields: ['name.vi', 'name.en', 'slug.vi', 'slug.en'],
      sort: { order: 1, createdAt: 1 }
    })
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
    if (SYSTEM_CATEGORIES.some((item) => item._id === category.id)) {
      throw new ConflictException('This category is required by the system')
    }
    if (await this.postModel.exists({ categoryId: category._id })) {
      throw new ConflictException('This category still has posts')
    }
    await category.deleteOne()
  }

  /** Creates a category the system needs once. Later changes by the office are kept. */
  private async ensureSystemCategory({ _id, name, slug }: (typeof SYSTEM_CATEGORIES)[number]) {
    try {
      await this.categoryModel.updateOne({ _id }, { $setOnInsert: { name, slug } }, { upsert: true })
    } catch (error) {
      if ((error as { code?: number }).code !== 11000) throw error
      // Another instance created it first, or another category holds the slug.
      if (await this.categoryModel.exists({ _id })) return
      this.logger.error(
        `The category "${name.vi}" was not created: another category uses the slug "${slug.vi}" or "${slug.en}". Rename that one and restart the app.`
      )
    }
  }
}

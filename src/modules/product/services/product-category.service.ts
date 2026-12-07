import { ConflictException, Injectable, NotFoundException, OnModuleInit } from '@nestjs/common'
import { InjectModel } from '@nestjs/mongoose'
import { Model } from 'mongoose'
import { paginate } from '@app/common/pagination/paginate'
import { ListQueryDto, Paginated } from '@app/common/pagination/pagination'
import { rejectDuplicate } from '@app/common/database/duplicate-key'
import { CreateProductCategoryDto, UpdateProductCategoryDto } from '../dto/product.dto'
import {
  PRODUCT_CATEGORY_COLLATION,
  ProductCategory,
  ProductCategoryDocument
} from '../schemas/product-category.schema'
import { Product } from '../schemas/product.schema'

const DUPLICATE_NAME = 'A category with this name already exists'

/** The categories are shared by all members: a member adds one that is missing, the office edits them. */
@Injectable()
export class ProductCategoryService implements OnModuleInit {
  constructor(
    @InjectModel(ProductCategory.name) private readonly categoryModel: Model<ProductCategory>,
    @InjectModel(Product.name) private readonly productModel: Model<Product>
  ) {}

  async onModuleInit() {
    await this.categoryModel.init() // make sure the unique index exists before the first write
  }

  /** All of them, by name: there are few enough to need no pages. */
  findAll(): Promise<ProductCategoryDocument[]> {
    return this.categoryModel.find().collation(PRODUCT_CATEGORY_COLLATION).sort({ name: 1, _id: 1 }).exec()
  }

  /** One page of the dashboard table, by name. */
  search(query: ListQueryDto): Promise<Paginated<ProductCategoryDocument>> {
    return paginate(this.categoryModel, query, {
      searchFields: ['name', 'description'],
      sort: { name: 1 },
      collation: PRODUCT_CATEGORY_COLLATION
    })
  }

  async findById(id: string): Promise<ProductCategoryDocument> {
    const category = await this.categoryModel.findById(id).exec()
    if (!category) throw new NotFoundException('Category not found')
    return category
  }

  async exists(id: string): Promise<boolean> {
    return !!(await this.categoryModel.exists({ _id: id }))
  }

  async findNames(ids: string[]): Promise<Map<string, string>> {
    const categories = await this.categoryModel.find({ _id: { $in: ids } }, { name: 1 }).exec()
    return new Map(categories.map((category) => [category.id as string, category.name]))
  }

  /** How many products each category holds, of every status. */
  async countProducts(): Promise<Map<string, number>> {
    const totals = await this.productModel.aggregate<{ _id: unknown; total: number }>([
      { $group: { _id: '$categoryId', total: { $sum: 1 } } }
    ])
    return new Map(totals.map(({ _id, total }) => [String(_id), total]))
  }

  create(dto: CreateProductCategoryDto): Promise<ProductCategoryDocument> {
    const { description, ...fields } = dto
    return rejectDuplicate(
      this.categoryModel.create({ ...fields, description: description ?? undefined }),
      DUPLICATE_NAME
    )
  }

  async update(id: string, dto: UpdateProductCategoryDto): Promise<ProductCategoryDocument> {
    const category = await this.findById(id)
    category.set(dto)
    await rejectDuplicate(category.save(), DUPLICATE_NAME)
    return category
  }

  /** A category that still has products stays: the products would be left without one. */
  async delete(id: string): Promise<void> {
    const category = await this.findById(id)
    if (await this.productModel.exists({ categoryId: category._id })) {
      throw new ConflictException('This category still has products')
    }
    await category.deleteOne()
  }
}

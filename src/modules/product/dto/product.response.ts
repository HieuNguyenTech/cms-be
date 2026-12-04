import { ProductCategoryDocument } from '../schemas/product-category.schema'
import { CirculationForm, ProductDocument, ProductStatus, Validity } from '../schemas/product.schema'

export class ProductCategoryResponse {
  id: string
  name: string
  description?: string
  /** Products of every status, in the lists of the office. */
  productCount?: number

  static from(category: ProductCategoryDocument, productCount?: number): ProductCategoryResponse {
    return {
      id: category.id,
      name: category.name,
      description: category.description ?? undefined,
      productCount
    }
  }
}

/** What the website shows. */
export class PublicProductResponse {
  id: string
  memberId: string
  /** Name of the member who owns it. */
  ownerName?: string
  categoryId: string
  categoryName?: string
  name: string
  code: string
  species: string
  form: CirculationForm
  author?: string
  decisionNumber?: string
  issuedOn?: string
  growthDuration?: string
  averageYield?: string
  region?: string
  validity: Validity
  /** Name of the decision file, when there is one. */
  documentName?: string

  static from(product: ProductDocument, ownerName?: string, categoryName?: string): PublicProductResponse {
    return {
      id: product.id,
      memberId: product.memberId.toString(),
      ownerName,
      categoryId: product.categoryId.toString(),
      categoryName,
      name: product.name,
      code: product.code,
      species: product.species,
      form: product.form,
      author: product.author,
      decisionNumber: product.decisionNumber,
      issuedOn: product.issuedOn,
      growthDuration: product.growthDuration,
      averageYield: product.averageYield,
      region: product.region,
      validity: product.validity,
      documentName: product.document?.originalName
    }
  }
}

/** For the owner and the office. */
export class ProductResponse extends PublicProductResponse {
  status: ProductStatus
  rejectReason?: string
  /** Only counts once approved. */
  isPublished: boolean
  revision: number
  updatedAt: Date

  static fromReview(product: ProductDocument, ownerName?: string, categoryName?: string): ProductResponse {
    return {
      ...PublicProductResponse.from(product, ownerName, categoryName),
      status: product.status,
      rejectReason: product.rejectReason,
      isPublished: product.isPublished !== false,
      revision: product.revision,
      updatedAt: product.updatedAt
    }
  }
}

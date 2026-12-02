import { applyDecorators } from '@nestjs/common'
import { Transform, Type } from 'class-transformer'
import {
  IsBase64,
  IsBoolean,
  IsIn,
  IsInt,
  IsISO8601,
  IsMongoId,
  IsNotEmpty,
  IsOptional,
  IsString,
  Length,
  Matches,
  MaxLength,
  Min,
  ValidateNested
} from 'class-validator'
import { ListQueryDto } from '@app/common/pagination/pagination'
import { IsOmittable } from '@app/common/validation/is-omittable.decorator'
import { CirculationForm, ProductStatus, Validity } from '../schemas/product.schema'

const trim = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value)

/** A form sends an untouched optional field as an empty string. */
const trimToUndefined = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() || undefined : value

/** An emptied field is sent as an empty string or `null`: both erase the stored value. */
const trimToNull = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() || null : value

const Required = (maxLength: number) => applyDecorators(Transform(trim), IsString(), Length(1, maxLength))
const Optional = (maxLength: number) =>
  applyDecorators(Transform(trimToUndefined), IsOptional(), IsString(), MaxLength(maxLength))

export class CreateProductCategoryDto {
  @Required(150) name: string
  @Transform(trimToNull) @IsOptional() @IsString() @MaxLength(2000) description?: string | null
}

export class UpdateProductCategoryDto {
  @IsOmittable() @Required(150) name?: string
  @Transform(trimToNull) @IsOptional() @IsString() @MaxLength(2000) description?: string | null
}

export class ProductFileDto {
  @Required(255) filename: string

  /** Base64-encoded content of a PDF file. */
  @IsNotEmpty() @IsBase64() data: string
}

/** A product as its owner enters it. Saved as a whole. */
export class SaveProductDto {
  @IsMongoId() categoryId: string
  @Required(200) name: string
  @Required(50) code: string
  @Required(200) species: string
  @IsIn(Object.values(CirculationForm)) form: CirculationForm
  @Optional(300) author?: string
  @Optional(100) decisionNumber?: string

  @Transform(trimToUndefined)
  @IsOptional()
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  @IsISO8601({ strict: true })
  issuedOn?: string

  @Optional(100) growthDuration?: string
  @Optional(100) averageYield?: string
  @Optional(300) region?: string
  @IsIn(Object.values(Validity)) validity: Validity

  /** Replaces the saved decision file. Omit to keep it. */
  @IsOptional()
  @ValidateNested()
  @Type(() => ProductFileDto)
  document?: ProductFileDto

  @IsOptional() @IsBoolean() removeDocument?: boolean
}

export class ReviewProductDto {
  @IsIn([ProductStatus.Approved, ProductStatus.Rejected]) status: ProductStatus

  /** The `revision` the reviewer read. */
  @IsInt() @Min(1) revision: number

  /** Shown to the owner when rejected. */
  @Optional(1000) rejectReason?: string
}

/** What both lists can be narrowed by. */
class ProductFilterDto extends ListQueryDto {
  @IsOptional() @IsMongoId() categoryId?: string
  @IsOptional() @IsMongoId() memberId?: string
  @IsOptional() @IsIn(Object.values(CirculationForm)) form?: CirculationForm
  @IsOptional() @IsIn(Object.values(Validity)) validity?: Validity
}

/** The office's list. */
export class ProductQueryDto extends ProductFilterDto {
  @IsOptional() @IsIn(Object.values(ProductStatus)) status?: ProductStatus
}

/** The website's list: approved products only. */
export class PublicProductQueryDto extends ProductFilterDto {}

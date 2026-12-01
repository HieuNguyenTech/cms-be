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
import { CirculationForm, CropGroup, ReviewStatus, Validity } from '../schemas/variety.schema'

const trim = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value)

/** A form sends an untouched optional field as an empty string. */
const trimToUndefined = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() || undefined : value

const Required = (maxLength: number) => applyDecorators(Transform(trim), IsString(), Length(1, maxLength))
const Optional = (maxLength: number) =>
  applyDecorators(Transform(trimToUndefined), IsOptional(), IsString(), MaxLength(maxLength))

export class VarietyFileDto {
  @Required(255) filename: string

  /** Base64-encoded content of a PDF file. */
  @IsNotEmpty() @IsBase64() data: string
}

/** A variety as its owner enters it. Saved as a whole. */
export class SaveVarietyDto {
  @Required(200) name: string
  @Required(50) code: string
  @IsIn(Object.values(CropGroup)) cropGroup: CropGroup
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
  @Type(() => VarietyFileDto)
  document?: VarietyFileDto

  @IsOptional() @IsBoolean() removeDocument?: boolean
}

export class ReviewVarietyDto {
  @IsIn([ReviewStatus.Approved, ReviewStatus.Rejected]) status: ReviewStatus

  /** The `revision` the reviewer read. */
  @IsInt() @Min(1) revision: number

  /** Shown to the owner when rejected. */
  @Optional(1000) rejectReason?: string
}

export class VarietyQueryDto extends ListQueryDto {
  @IsOptional() @IsIn(Object.values(ReviewStatus)) status?: ReviewStatus
}

export class PublicVarietyQueryDto {
  @IsMongoId() memberId: string
}

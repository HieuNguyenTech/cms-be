import { Transform, Type } from 'class-transformer'
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsMongoId,
  IsNotEmpty,
  IsString,
  IsUrl,
  Max,
  MaxLength,
  Min,
  ValidateIf,
  ValidateNested
} from 'class-validator'
import { IsOmittable } from '@app/common/validation/is-omittable.decorator'
import {
  RESEARCH_APPROVAL_STATUSES,
  RESEARCH_PROJECT_STATUSES,
  ResearchApprovalStatus,
  ResearchProjectStatus
} from '../research.types'

const trim = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value)
/** A text in each website language. The Vietnamese one is the fallback, so the English may stay empty. */
function localizedDto(max: number, viRequired: boolean) {
  class LocalizedDto {
    @Transform(trim)
    @IsString()
    @MaxLength(max)
    @ValidateIf((_, value) => viRequired || value !== '')
    @IsNotEmpty()
    vi: string

    @Transform(trim)
    @IsString()
    @MaxLength(max)
    en: string
  }
  return LocalizedDto
}

export class ResearchTitleDto extends localizedDto(500, true) {}
export class ResearchNameDto extends localizedDto(300, false) {}
export class ResearchTextDto extends localizedDto(5000, false) {}
export class ResearchLineDto extends localizedDto(1000, true) {}
export class ResearchProgressTitleDto extends localizedDto(300, true) {}

const URL_OPTIONS = { protocols: ['http', 'https'], require_protocol: true, require_tld: false }

export class ResearchProgressDto {
  @IsInt()
  @Min(1900)
  @Max(2200)
  year: number

  @ValidateNested()
  @Type(() => ResearchProgressTitleDto)
  title: ResearchProgressTitleDto

  @IsOmittable()
  @IsIn(RESEARCH_PROJECT_STATUSES)
  status?: ResearchProjectStatus
}

export class CreateResearchProjectDto {
  @ValidateNested()
  @Type(() => ResearchTitleDto)
  title: ResearchTitleDto

  @IsOmittable()
  @Transform(trim)
  @IsString()
  @MaxLength(100)
  code?: string

  @IsOmittable()
  @IsIn(RESEARCH_PROJECT_STATUSES)
  status?: ResearchProjectStatus

  @IsOmittable()
  @ValidateNested()
  @Type(() => ResearchNameDto)
  field?: ResearchNameDto

  @IsOmittable()
  @Transform(trim)
  @IsString()
  @MaxLength(200)
  leader?: string

  @IsOmittable()
  @ValidateNested()
  @Type(() => ResearchNameDto)
  hostOrganization?: ResearchNameDto

  /** `null` clears it. */
  @IsOmittable()
  @ValidateIf((_, value) => value !== null)
  @IsInt()
  @Min(1900)
  @Max(2200)
  startYear?: number | null

  @IsOmittable()
  @ValidateIf((_, value) => value !== null)
  @IsInt()
  @Min(1900)
  @Max(2200)
  endYear?: number | null

  @IsOmittable()
  @ValidateNested()
  @Type(() => ResearchTextDto)
  objective?: ResearchTextDto

  @IsOmittable()
  @IsArray()
  @ArrayMaxSize(50)
  @ValidateNested({ each: true })
  @Type(() => ResearchLineDto)
  contents?: ResearchLineDto[]

  @IsOmittable()
  @IsArray()
  @ArrayMaxSize(50)
  @ValidateNested({ each: true })
  @Type(() => ResearchProgressDto)
  progress?: ResearchProgressDto[]

  /** An empty string means "none". */
  @IsOmittable()
  @Transform(trim)
  @ValidateIf((_, value) => value !== '')
  @IsUrl(URL_OPTIONS)
  @MaxLength(2000)
  pdfUrl?: string

  @IsOmittable()
  @IsArray()
  @ArrayMaxSize(50)
  @IsMongoId({ each: true })
  related?: string[]

  @IsOmittable()
  @IsBoolean()
  isPublished?: boolean
}

/** Every field is optional when updating; `title` cannot be emptied. */
export class UpdateResearchProjectDto extends CreateResearchProjectDto {
  @IsOmittable()
  @ValidateNested()
  @Type(() => ResearchTitleDto)
  declare title: ResearchTitleDto
}

export class ReviewResearchProjectDto {
  @IsIn(RESEARCH_APPROVAL_STATUSES)
  approvalStatus: ResearchApprovalStatus

  @IsOmittable()
  @Transform(trim)
  @IsString()
  @MaxLength(1000)
  approvalNote?: string
}

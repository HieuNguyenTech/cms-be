import { Transform, Type } from 'class-transformer'
import {
  ArrayMaxSize,
  ArrayMinSize,
  ArrayUnique,
  IsArray,
  IsEmail,
  IsIn,
  IsMongoId,
  IsObject,
  IsOptional,
  IsString,
  Length,
  MaxLength,
  ValidateNested
} from 'class-validator'
import { ListQueryDto } from '@app/common/pagination/pagination'
import { IsOmittable } from '@app/common/validation/is-omittable.decorator'
import { BranchStatus, MAX_BRANCH_DEPUTIES, toBranchName } from '../schemas/branch.schema'

/** How many members one request may put in a branch. */
export const MAX_BRANCH_ASSIGNMENT = 100

const toName = ({ value }: { value: unknown }) => (typeof value === 'string' ? toBranchName(value) : value)

/** An emptied field is sent as an empty string or `null`: both erase the stored value. */
const trimToNull = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() || null : value

const trim = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value)

export class BranchOfficerDto {
  /** An approved member. Omitted for a person who is typed in. */
  @Transform(trimToNull) @IsOptional() @IsMongoId() memberId?: string | null
  @Transform(trim) @IsString() @Length(1, 150) name: string
  @Transform(trimToNull) @IsOptional() @IsString() @MaxLength(30) phone?: string | null
  @Transform(trimToNull) @IsOptional() @IsEmail() @MaxLength(254) email?: string | null
}

class BranchDetailsDto {
  @IsOmittable() @IsIn(Object.values(BranchStatus)) status?: BranchStatus

  /** `null` leaves the branch without a head. */
  @IsOptional()
  @IsObject()
  @ValidateNested()
  @Type(() => BranchOfficerDto)
  leader?: BranchOfficerDto | null

  /** The whole list: it replaces the stored one. */
  @IsOmittable()
  @IsArray()
  @ArrayMaxSize(MAX_BRANCH_DEPUTIES)
  @IsObject({ each: true })
  @ValidateNested({ each: true })
  @Type(() => BranchOfficerDto)
  deputies?: BranchOfficerDto[]

  @Transform(trimToNull) @IsOptional() @IsString() @MaxLength(2000) scope?: string | null
  @Transform(trimToNull) @IsOptional() @IsString() @MaxLength(30) phone?: string | null
  @Transform(trimToNull) @IsOptional() @IsEmail() @MaxLength(254) email?: string | null
  @Transform(trimToNull) @IsOptional() @IsString() @MaxLength(2000) description?: string | null
}

export class CreateBranchDto extends BranchDetailsDto {
  @Transform(toName) @IsString() @Length(1, 150) name: string
}

export class UpdateBranchDto extends BranchDetailsDto {
  @IsOmittable() @Transform(toName) @IsString() @Length(1, 150) name?: string
}

export class AddBranchMembersDto {
  /** Members to put in the branch. One that is in another branch moves. */
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(MAX_BRANCH_ASSIGNMENT)
  @ArrayUnique()
  @IsMongoId({ each: true })
  memberIds: string[]
}

/** One page of branches for the dashboard table. */
export class BranchQueryDto extends ListQueryDto {
  @IsOptional() @IsIn(Object.values(BranchStatus)) status?: BranchStatus
}

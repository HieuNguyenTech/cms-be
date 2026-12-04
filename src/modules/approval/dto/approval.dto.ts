import { Transform } from 'class-transformer'
import { IsIn, IsMongoId, IsOptional, IsString, MaxLength } from 'class-validator'
import { ListQueryDto } from '@app/common/pagination/pagination'
import { IsOmittable } from '@app/common/validation/is-omittable.decorator'
import { ApprovalStatus, ApprovalType } from '../approval.types'
import type { ApprovalDecision } from '../approval.types'

const trim = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value)

export class SubmitApprovalDto {
  @IsIn(Object.values(ApprovalType)) type: ApprovalType

  /** The record to send; for `branch_join`, the branch. */
  @IsMongoId() targetId: string

  @IsOmittable() @Transform(trim) @IsString() @MaxLength(1000) note?: string
}

export class WithdrawApprovalDto {
  @IsOmittable() @Transform(trim) @IsString() @MaxLength(1000) note?: string
}

export class DecideApprovalDto {
  @IsIn([ApprovalStatus.Approved, ApprovalStatus.Rejected]) status: ApprovalDecision

  /** Required to reject; shown to the member. */
  @IsOmittable() @Transform(trim) @IsString() @MaxLength(1000) reason?: string
}

/** The requests of the signed-in member: all of them unless filtered. */
export class OwnApprovalQueryDto extends ListQueryDto {
  @IsOptional() @IsIn(Object.values(ApprovalType)) type?: ApprovalType
  @IsOptional() @IsIn(Object.values(ApprovalStatus)) status?: ApprovalStatus
}

export class ApprovalQueryDto extends ListQueryDto {
  @IsOptional() @IsIn(Object.values(ApprovalType)) type?: ApprovalType
  /** `pending` when omitted. */
  @IsOptional() @IsIn(Object.values(ApprovalStatus)) status?: ApprovalStatus
}

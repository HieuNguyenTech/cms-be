import { ApiProperty } from '@nestjs/swagger'
import { Transform } from 'class-transformer'
import { IsString, MaxLength, MinLength } from 'class-validator'

export const MIN_TERM_LENGTH = 2
export const MAX_TERM_LENGTH = 50

export class RecordSearchDto {
  @ApiProperty({ minLength: MIN_TERM_LENGTH, maxLength: MAX_TERM_LENGTH })
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.normalize('NFC').replace(/\s+/g, ' ').trim() : value
  )
  @IsString()
  @MinLength(MIN_TERM_LENGTH)
  @MaxLength(MAX_TERM_LENGTH)
  term: string
}

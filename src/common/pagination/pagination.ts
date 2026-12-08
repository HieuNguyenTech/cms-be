import { ApiPropertyOptional } from '@nestjs/swagger'
import { Transform, Type } from 'class-transformer'
import { IsInt, IsOptional, IsString, Max, MaxLength, Min } from 'class-validator'

export const DEFAULT_LIMIT = 20
export const MAX_LIMIT = 100
/** Keeps the number of skipped records within what the database accepts. */
export const MAX_PAGE = 100_000
export const MAX_SEARCH_LENGTH = 100

/** An empty search box means no search. Composed characters, as the stored text normally has. */
export const toSearchText = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.normalize('NFC').trim() || undefined : value

/** The query of every paginated list. Extend it to add the filters of one list. */
export class ListQueryDto {
  @ApiPropertyOptional({ minimum: 1, maximum: MAX_PAGE, default: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(MAX_PAGE)
  page: number = 1

  @ApiPropertyOptional({ minimum: 1, maximum: MAX_LIMIT, default: DEFAULT_LIMIT })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(MAX_LIMIT)
  limit: number = DEFAULT_LIMIT

  /** A part of a text, in any letter case. Each list defines the fields it looks in. */
  @ApiPropertyOptional({ maxLength: MAX_SEARCH_LENGTH })
  @IsOptional()
  @Transform(toSearchText)
  @IsString()
  @MaxLength(MAX_SEARCH_LENGTH)
  search?: string
}

export class Paginated<T> {
  constructor(
    readonly items: T[],
    readonly total: number,
    readonly page: number,
    readonly limit: number
  ) {}

  map<R>(mapper: (item: T) => R): Paginated<R> {
    return new Paginated(this.items.map(mapper), this.total, this.page, this.limit)
  }
}

import { applyDecorators } from '@nestjs/common'
import { Transform } from 'class-transformer'
import { ArrayMaxSize, ArrayUnique, IsArray, IsString, Length } from 'class-validator'

const trim = (item: unknown) => (typeof item === 'string' ? item.trim() : item)
const trimEach = ({ value }: { value: unknown }) => (Array.isArray(value) ? value.map(trim) : value)

/** May be an empty list. */
const Words = () =>
  applyDecorators(
    Transform(trimEach),
    IsArray(),
    ArrayMaxSize(30),
    ArrayUnique(),
    IsString({ each: true }),
    Length(1, 100, { each: true })
  )

export class LocalizedListDto {
  @Words() vi: string[]
  @Words() en: string[]
}

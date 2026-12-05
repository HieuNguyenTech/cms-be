import { applyDecorators } from '@nestjs/common'
import { IsByteLength, IsString, Matches, MinLength } from 'class-validator'

/** bcrypt only reads the first 72 bytes of a password, so longer ones are rejected. */
export const PASSWORD_RULES = { minLength: 6, maxBytes: 72 }

export const IsPassword = () =>
  applyDecorators(
    IsString(),
    MinLength(PASSWORD_RULES.minLength),
    IsByteLength(0, PASSWORD_RULES.maxBytes),
    Matches(/\p{Lu}/u, { message: '$property must contain an uppercase letter' }),
    Matches(/[^\p{L}\p{M}\p{N}\s]/u, { message: '$property must contain a special character' })
  )

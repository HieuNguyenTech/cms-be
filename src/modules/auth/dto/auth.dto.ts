import { Transform } from 'class-transformer'
import { IsEmail, IsNotEmpty, IsString, Length, Matches, MaxLength } from 'class-validator'
import { IsOmittable } from '@app/common/validation/is-omittable.decorator'
import { IsPassword } from '../../user/dto/is-password.decorator'

export class LoginDto {
  @IsEmail()
  email: string

  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  password: string
}

export class RefreshTokenDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  refreshToken: string
}

const trim = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value)

/** What users may change about themselves. The email is the login and stays with the administrators. */
export class UpdateProfileDto {
  @IsOmittable()
  @Transform(trim)
  @IsString()
  @Length(1, 100)
  name?: string

  /** An empty string removes the number. */
  @IsOmittable()
  @Transform(trim)
  @IsString()
  @MaxLength(20)
  @Matches(/^[0-9+ ().-]*$/, { message: 'phone must be a phone number' })
  phone?: string
}

export class ForgotPasswordDto {
  @IsEmail()
  email: string
}

export class ResetPasswordDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  token: string

  @IsPassword()
  newPassword: string
}

export class ChangePasswordDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  currentPassword: string

  @IsPassword()
  newPassword: string
}

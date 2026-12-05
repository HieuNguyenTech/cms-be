import { Body, Controller, Get, HttpCode, HttpStatus, Patch, Post, Put } from '@nestjs/common'
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger'
import { minutes, Throttle } from '@nestjs/throttler'
import type { AuthUser } from '@app/common/auth/auth-user'
import { CurrentUser } from '@app/common/decorators/current-user.decorator'
import { Public } from '@app/common/decorators/public.decorator'
import { AuthService } from '../services/auth.service'
import { PasswordResetService } from '../services/password-reset.service'
import {
  ChangePasswordDto,
  ForgotPasswordDto,
  LoginDto,
  RefreshTokenDto,
  ResetPasswordDto,
  UpdateProfileDto
} from '../dto/auth.dto'
import { TokenResponse } from '../dto/token.response'

@ApiTags('auth')
@Controller('auth')
export class AuthController {
  constructor(
    private readonly authService: AuthService,
    private readonly passwordResetService: PasswordResetService
  ) {}

  @Public()
  @Post('login')
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { ttl: minutes(1), limit: 10 } })
  login(@Body() dto: LoginDto): Promise<TokenResponse> {
    return this.authService.login(dto)
  }

  @Public()
  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { ttl: minutes(1), limit: 20 } })
  refresh(@Body() { refreshToken }: RefreshTokenDto): Promise<TokenResponse> {
    return this.authService.refresh(refreshToken)
  }

  @Public()
  @Post('forgot-password')
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { ttl: minutes(1), limit: 3 } })
  forgotPassword(@Body() dto: ForgotPasswordDto): Promise<void> {
    return this.passwordResetService.request(dto)
  }

  @Public()
  @Post('reset-password')
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { ttl: minutes(1), limit: 5 } })
  resetPassword(@Body() dto: ResetPasswordDto): Promise<void> {
    return this.passwordResetService.reset(dto)
  }

  @ApiBearerAuth()
  @Get('me')
  me(@CurrentUser() user: AuthUser): Omit<AuthUser, 'sessionId'> {
    return toProfile(user)
  }

  @ApiBearerAuth()
  @Patch('me')
  async updateMe(
    @CurrentUser() user: AuthUser,
    @Body() dto: UpdateProfileDto
  ): Promise<Omit<AuthUser, 'sessionId'>> {
    return toProfile(await this.authService.updateProfile(user, dto))
  }

  @ApiBearerAuth()
  @Post('logout')
  @HttpCode(HttpStatus.OK)
  logout(@CurrentUser() user: AuthUser): Promise<void> {
    return this.authService.logout(user)
  }

  @ApiBearerAuth()
  @Put('password')
  @Throttle({ default: { ttl: minutes(1), limit: 5 } })
  changePassword(@CurrentUser() user: AuthUser, @Body() dto: ChangePasswordDto): Promise<void> {
    return this.authService.changePassword(user, dto)
  }
}

/** Only the fields listed here ever leave the API. */
function toProfile({ id, email, name, phone, isSuperAdmin, permissions }: AuthUser) {
  return { id, email, name, phone, isSuperAdmin, permissions }
}

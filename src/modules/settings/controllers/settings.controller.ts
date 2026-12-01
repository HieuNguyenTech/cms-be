import { BadRequestException, Body, Controller, Get, HttpCode, HttpStatus, Post, Put } from '@nestjs/common'
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger'
import { minutes, Throttle } from '@nestjs/throttler'
import { Public } from '@app/common/decorators/public.decorator'
import { RequirePermissions } from '@app/common/decorators/require-permissions.decorator'
import { MailService } from '@app/core/mail/mail.service'
import { ContactSettingsDto, MailSettingsDto, SiteSettingsDto, TestMailDto } from '../dto/settings.dto'
import { PublicSettingsResponse, SettingsResponse } from '../dto/settings.response'
import { SettingsService } from '../services/settings.service'
import { SETTINGS_PERMISSIONS } from '../settings.permissions'

@ApiTags('settings')
@Controller('settings')
export class SettingsController {
  constructor(
    private readonly settingsService: SettingsService,
    private readonly mailService: MailService
  ) {}

  @Public()
  @Get('public')
  async publicSettings(): Promise<PublicSettingsResponse> {
    return PublicSettingsResponse.from(await this.settingsService.find())
  }

  @ApiBearerAuth()
  @Get()
  @RequirePermissions(SETTINGS_PERMISSIONS.Manage)
  get(): Promise<SettingsResponse> {
    return this.settingsService.describe()
  }

  @ApiBearerAuth()
  @Put('contact')
  @RequirePermissions(SETTINGS_PERMISSIONS.Manage)
  async saveContact(@Body() dto: ContactSettingsDto): Promise<SettingsResponse> {
    await this.settingsService.saveContact(dto)
    return this.settingsService.describe()
  }

  @ApiBearerAuth()
  @Put('site')
  @RequirePermissions(SETTINGS_PERMISSIONS.Manage)
  async saveSite(@Body() dto: SiteSettingsDto): Promise<SettingsResponse> {
    await this.settingsService.saveSite(dto)
    return this.settingsService.describe()
  }

  @ApiBearerAuth()
  @Put('mail')
  @RequirePermissions(SETTINGS_PERMISSIONS.Manage)
  async saveMail(@Body() dto: MailSettingsDto): Promise<SettingsResponse> {
    await this.settingsService.saveMail(dto)
    return this.settingsService.describe()
  }

  /** Sends a message with the saved settings. */
  @ApiBearerAuth()
  @Post('mail/test')
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { ttl: minutes(1), limit: 5 } })
  @RequirePermissions(SETTINGS_PERMISSIONS.Manage)
  async testMail(@Body() { to }: TestMailDto): Promise<void> {
    if (!(await this.mailService.isConfigured())) {
      throw new BadRequestException('No mail server is configured')
    }
    try {
      await this.mailService.send({
        to,
        subject: 'Email thử từ hệ thống',
        text: 'Cấu hình email của hệ thống đã hoạt động.'
      })
    } catch (error) {
      // Shown to the administrator, who needs the answer of the server to fix the settings.
      throw new BadRequestException(error instanceof Error ? error.message : String(error))
    }
  }
}

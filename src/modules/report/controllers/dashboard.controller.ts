import { Controller, Get } from '@nestjs/common'
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger'
import type { AuthUser } from '@app/common/auth/auth-user'
import { CurrentUser } from '@app/common/decorators/current-user.decorator'
import { DashboardResponse } from '../dto/dashboard.response'
import { DashboardService } from '../services/dashboard.service'

/** Each section needs its own permission, so the service checks them. */
@ApiTags('reports')
@ApiBearerAuth()
@Controller('reports/dashboard')
export class DashboardController {
  constructor(private readonly dashboardService: DashboardService) {}

  @Get()
  overview(@CurrentUser() user: AuthUser): Promise<DashboardResponse> {
    return this.dashboardService.overview(user)
  }
}

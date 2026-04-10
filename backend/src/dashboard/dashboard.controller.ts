import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { DashboardService } from './dashboard.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { PermissionsGuard } from '../rbac/permissions.guard';
import { Permissions } from '../rbac/permissions.decorator';

@UseGuards(JwtAuthGuard, PermissionsGuard)
@Controller('dashboard')
export class DashboardController {
  constructor(private dashboard: DashboardService) {}

  @Permissions('dashboard.read')
  @Get('stats')
  stats() {
    return this.dashboard.stats();
  }

  @Permissions('dashboard.read')
  @Get('analytics')
  analytics(@Query('range') range?: string) {
    return this.dashboard.summary(range || 'month');
  }

  @Permissions('dashboard.read')
  @Get('summary')
  summary(@Query('range') range?: string) {
    return this.dashboard.summary(range || 'month');
  }

  @Permissions('dashboard.read')
  @Get('daybook')
  daybook(@Query('date') date?: string) {
    return this.dashboard.daybook(date);
  }
}


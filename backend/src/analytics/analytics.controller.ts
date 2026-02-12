import { Controller, Get, UseGuards } from '@nestjs/common';
import { AnalyticsService } from './analytics.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { PermissionsGuard } from '../rbac/permissions.guard';
import { Permissions } from '../rbac/permissions.decorator';

@UseGuards(JwtAuthGuard, PermissionsGuard)
@Controller('analytics')
export class AnalyticsController {
    constructor(private analytics: AnalyticsService) { }

    @Permissions('dashboard.read')
    @Get('total-revenue')
    totalRevenue() {
        return this.analytics.totalRevenue();
    }
}

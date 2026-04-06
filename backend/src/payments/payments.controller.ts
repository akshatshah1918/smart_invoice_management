import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { PaymentsService } from './payments.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { PermissionsGuard } from '../rbac/permissions.guard';
import { Permissions } from '../rbac/permissions.decorator';
import { PaymentMethod } from '@prisma/client';

@UseGuards(JwtAuthGuard, PermissionsGuard)
@Controller('payments')
export class PaymentsController {
  constructor(private readonly payments: PaymentsService) {}

  // GET /payments/analytics
  @Permissions('invoice.read')
  @Get('analytics')
  getAnalytics() {
    return this.payments.getAnalytics();
  }

  // GET /payments
  @Permissions('invoice.read')
  @Get()
  findAll(
    @Query('search') search?: string,
    @Query('status') status?: string,
    @Query('method') method?: PaymentMethod,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
    @Query('sortBy') sortBy?: string,
    @Query('sortDir') sortDir?: 'asc' | 'desc',
  ) {
    return this.payments.findAll({
      search,
      status,
      method,
      page: page ? Number(page) : undefined,
      limit: limit ? Number(limit) : undefined,
      sortBy,
      sortDir,
    });
  }
}

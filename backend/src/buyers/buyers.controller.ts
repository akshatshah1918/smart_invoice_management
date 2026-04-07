import { Body, Controller, Delete, Get, Param, Patch, Post, Put, Query, UseGuards } from '@nestjs/common';
import { BuyersService } from './buyers.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { PermissionsGuard } from '../rbac/permissions.guard';
import { Permissions } from '../rbac/permissions.decorator';
import { Status } from '@prisma/client';
import { CreateBuyerDto } from './dto/create-buyer.dto';
import { UpdateBuyerDto } from './dto/update-buyer.dto';

@UseGuards(JwtAuthGuard, PermissionsGuard)
@Controller('buyers')
export class BuyersController {
  constructor(private buyers: BuyersService) { }

  @Permissions('buyer.read')
  @Get('stats')
  getStats() {
    return this.buyers.getStats();
  }

  @Permissions('buyer.read')
  @Get()
  findAll(
    @Query('search') search?: string,
    @Query('status') status?: Status,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    return this.buyers.findAll({
      search,
      status,
      page: page ? Number(page) : undefined,
      limit: limit ? Number(limit) : undefined,
    });
  }

  @Permissions('buyer.create')
  @Post()
  create(@Body() dto: CreateBuyerDto) {
    return this.buyers.create(dto);
  }

  @Permissions('buyer.update')
  @Put(':id')
  update(@Param('id') id: string, @Body() dto: UpdateBuyerDto) {
    return this.buyers.update(Number(id), dto);
  }

  @Permissions('buyer.archive')
  @Patch(':id/archive')
  archive(@Param('id') id: string) {
    return this.buyers.archive(Number(id));
  }

  @Permissions('buyer.restore')
  @Patch(':id/restore')
  restore(@Param('id') id: string) {
    return this.buyers.restore(Number(id));
  }

  @Permissions('buyer.delete')
  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.buyers.remove(Number(id));
  }

  @Permissions('buyer.read')
  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.buyers.findOne(Number(id));
  }

  @Permissions('buyer.read')
  @Get(':id/ledger')
  getLedger(@Param('id') id: string) {
    return this.buyers.getLedger(Number(id));
  }

  @Permissions('buyer.read')
  @Get(':id/invoices')
  getInvoices(@Param('id') id: string) {
    return this.buyers.getInvoices(Number(id));
  }

  @Permissions('buyer.read')
  @Get(':id/payments')
  getPayments(@Param('id') id: string) {
    return this.buyers.getPayments(Number(id));
  }
}

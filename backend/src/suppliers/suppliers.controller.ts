import { Body, Controller, Delete, Get, Param, Patch, Post, Put, Query, UseGuards } from '@nestjs/common';
import { SuppliersService } from './suppliers.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { PermissionsGuard } from '../rbac/permissions.guard';
import { Permissions } from '../rbac/permissions.decorator';
import { Status } from '@prisma/client';
import { CreateSupplierDto } from './dto/create-supplier.dto';
import { UpdateSupplierDto } from './dto/update-supplier.dto';

@UseGuards(JwtAuthGuard, PermissionsGuard)
@Controller('suppliers')
export class SuppliersController {
  constructor(private suppliers: SuppliersService) { }

  @Permissions('supplier.read')
  @Get('stats')
  getStats() {
    return this.suppliers.getStats();
  }

  @Permissions('supplier.read')
  @Get()
  findAll(
    @Query('search') search?: string,
    @Query('status') status?: Status,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    return this.suppliers.findAll({
      search,
      status,
      page: page ? Number(page) : undefined,
      limit: limit ? Number(limit) : undefined,
    });
  }

  @Permissions('supplier.create')
  @Post()
  create(@Body() dto: CreateSupplierDto) {
    return this.suppliers.create(dto);
  }

  @Permissions('supplier.update')
  @Put(':id')
  update(@Param('id') id: string, @Body() dto: UpdateSupplierDto) {
    return this.suppliers.update(Number(id), dto);
  }

  @Permissions('supplier.archive')
  @Patch(':id/archive')
  archive(@Param('id') id: string) {
    return this.suppliers.archive(Number(id));
  }

  @Permissions('supplier.restore')
  @Patch(':id/restore')
  restore(@Param('id') id: string) {
    return this.suppliers.restore(Number(id));
  }

  @Permissions('supplier.delete')
  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.suppliers.remove(Number(id));
  }
}

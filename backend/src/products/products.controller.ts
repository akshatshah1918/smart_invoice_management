import { Body, Controller, Delete, Get, Param, Patch, Post, Put, Query, UseGuards } from '@nestjs/common';
import { ProductsService } from './products.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { PermissionsGuard } from '../rbac/permissions.guard';
import { Permissions } from '../rbac/permissions.decorator';
import { Status } from '@prisma/client';
import { CreateProductDto } from './dto/create-product.dto';
import { UpdateProductDto } from './dto/update-product.dto';

@UseGuards(JwtAuthGuard, PermissionsGuard)
@Controller('products')
export class ProductsController {
  constructor(private products: ProductsService) { }

  @Permissions('product.read')
  @Get('stats')
  getStats() {
    return this.products.getStats();
  }

  @Permissions('product.read')
  @Get()
  findAll(
    @Query('search') search?: string,
    @Query('status') status?: Status,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    return this.products.findAll({
      search,
      status,
      page: page ? Number(page) : undefined,
      limit: limit ? Number(limit) : undefined,
    });
  }

  @Permissions('product.create')
  @Post()
  create(@Body() dto: CreateProductDto) {
    return this.products.create(dto);
  }

  @Permissions('product.update')
  @Put(':id')
  update(@Param('id') id: string, @Body() dto: UpdateProductDto) {
    return this.products.update(Number(id), dto);
  }

  @Permissions('product.archive')
  @Patch(':id/archive')
  archive(@Param('id') id: string) {
    return this.products.archive(Number(id));
  }

  @Permissions('product.restore')
  @Patch(':id/restore')
  restore(@Param('id') id: string) {
    return this.products.restore(Number(id));
  }

  @Permissions('product.delete')
  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.products.remove(Number(id));
  }
}

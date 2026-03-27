import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Status } from '@prisma/client';
import { CreateProductDto } from './dto/create-product.dto';
import { UpdateProductDto } from './dto/update-product.dto';

@Injectable()
export class ProductsService {
  constructor(private prisma: PrismaService) { }

  async getStats() {
    const [totalProducts, stockAgg, lowStockItems, priceAgg] = await Promise.all([
      this.prisma.product.count({ where: { status: Status.ACTIVE } }),
      this.prisma.product.aggregate({
        _sum: { stock: true },
        where: { status: Status.ACTIVE },
      }),
      this.prisma.product.count({
        where: { status: Status.ACTIVE, stock: { lt: 10 } },
      }),
      this.prisma.product.aggregate({
        _avg: { price: true },
        where: { status: Status.ACTIVE },
      }),
    ]);

    return {
      totalProducts,
      totalStock: stockAgg._sum.stock || 0,
      lowStockItems,
      averagePrice: priceAgg._avg.price || 0,
    };
  }

  async findAll(params: { search?: string; status?: Status; page?: number; limit?: number }) {
    const search = params.search?.trim();
    const status = params.status ?? Status.ACTIVE;
    const page = Math.max(1, params.page ?? 1);
    const limit = Math.max(1, Math.min(100, params.limit ?? 10));
    const skip = (page - 1) * limit;

    const where = {
      status,
      ...(search
        ? {
          OR: [
            { sku: { contains: search, mode: 'insensitive' as const } },
            { name: { contains: search, mode: 'insensitive' as const } },
            { category: { contains: search, mode: 'insensitive' as const } },
            { supplier: { name: { contains: search, mode: 'insensitive' as const } } },
          ],
        }
        : {}),
    };

    const [data, total] = await Promise.all([
      this.prisma.product.findMany({
        where,
        include: { supplier: true },
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
      }),
      this.prisma.product.count({ where }),
    ]);

    return {
      data,
      total,
      page,
      totalPages: Math.ceil(total / limit),
    };
  }

  async create(dto: CreateProductDto) {
    const exists = await this.prisma.product.findUnique({ where: { sku: dto.sku } });
    if (exists) throw new BadRequestException('SKU already exists');
    return this.prisma.product.create({ data: dto });
  }

  async update(id: number, dto: UpdateProductDto) {
    await this.ensureExists(id);
    return this.prisma.product.update({ where: { id }, data: dto });
  }

  async archive(id: number) {
    await this.ensureExists(id);
    return this.prisma.product.update({ where: { id }, data: { status: Status.ARCHIVED } });
  }

  async restore(id: number) {
    await this.ensureExists(id);
    return this.prisma.product.update({ where: { id }, data: { status: Status.ACTIVE } });
  }

  async remove(id: number) {
    await this.ensureExists(id);
    return this.prisma.product.delete({ where: { id } });
  }

  private async ensureExists(id: number) {
    const existing = await this.prisma.product.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Product not found');
  }
}

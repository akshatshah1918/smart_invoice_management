import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Status } from '@prisma/client';
import { CreateSupplierDto } from './dto/create-supplier.dto';
import { UpdateSupplierDto } from './dto/update-supplier.dto';

@Injectable()
export class SuppliersService {
  constructor(private prisma: PrismaService) { }

  async getStats() {
    const [totalSuppliers, activeSuppliers, archivedSuppliers, locations] =
      await Promise.all([
        this.prisma.supplier.count(),
        this.prisma.supplier.count({ where: { status: Status.ACTIVE } }),
        this.prisma.supplier.count({ where: { status: Status.ARCHIVED } }),
        this.prisma.supplier.findMany({
          where: { location: { not: null } },
          select: { location: true },
          distinct: ['location'],
        }),
      ]);

    return {
      totalSuppliers,
      activeSuppliers,
      archivedSuppliers,
      totalLocations: locations.length,
    };
  }

  async findAll(params: {
    search?: string;
    status?: Status;
    page?: number;
    limit?: number;
  }) {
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
            { name: { contains: search, mode: 'insensitive' as const } },
            { email: { contains: search, mode: 'insensitive' as const } },
            { contact: { contains: search, mode: 'insensitive' as const } },
            { location: { contains: search, mode: 'insensitive' as const } },
          ],
        }
        : {}),
    };

    const [data, total] = await Promise.all([
      this.prisma.supplier.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
      }),
      this.prisma.supplier.count({ where }),
    ]);

    return {
      data,
      total,
      page,
      totalPages: Math.ceil(total / limit),
    };
  }

  create(dto: CreateSupplierDto) {
    return this.prisma.supplier.create({ data: dto });
  }

  async update(id: number, dto: UpdateSupplierDto) {
    await this.ensureExists(id);
    return this.prisma.supplier.update({ where: { id }, data: dto });
  }

  async archive(id: number) {
    await this.ensureExists(id);
    return this.prisma.supplier.update({ where: { id }, data: { status: Status.ARCHIVED } });
  }

  async restore(id: number) {
    await this.ensureExists(id);
    return this.prisma.supplier.update({ where: { id }, data: { status: Status.ACTIVE } });
  }

  async remove(id: number) {
    await this.ensureExists(id);
    return this.prisma.supplier.delete({ where: { id } });
  }

  private async ensureExists(id: number) {
    const existing = await this.prisma.supplier.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Supplier not found');
  }
}

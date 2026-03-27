import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Status } from '@prisma/client';
import { CreateBuyerDto } from './dto/create-buyer.dto';
import { UpdateBuyerDto } from './dto/update-buyer.dto';

@Injectable()
export class BuyersService {
  constructor(private prisma: PrismaService) { }

  async getStats() {
    const [totalBuyers, activeBuyers, gstRegistered, locations] =
      await Promise.all([
        this.prisma.buyer.count(),
        this.prisma.buyer.count({ where: { status: Status.ACTIVE } }),
        this.prisma.buyer.count({
          where: {
            gstin: { not: null },
            NOT: { gstin: '' },
          },
        }),
        this.prisma.buyer.findMany({
          where: { location: { not: null } },
          select: { location: true },
          distinct: ['location'],
        }),
      ]);

    return {
      totalBuyers,
      activeBuyers,
      gstRegistered,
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
            { gstin: { contains: search, mode: 'insensitive' as const } },
            { location: { contains: search, mode: 'insensitive' as const } },
          ],
        }
        : {}),
    };

    const [data, total] = await Promise.all([
      this.prisma.buyer.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
      }),
      this.prisma.buyer.count({ where }),
    ]);

    return {
      data,
      total,
      page,
      totalPages: Math.ceil(total / limit),
    };
  }

  create(dto: CreateBuyerDto) {
    return this.prisma.buyer.create({ data: dto });
  }

  async update(id: number, dto: UpdateBuyerDto) {
    await this.ensureExists(id);
    return this.prisma.buyer.update({ where: { id }, data: dto });
  }

  async archive(id: number) {
    await this.ensureExists(id);
    return this.prisma.buyer.update({ where: { id }, data: { status: Status.ARCHIVED } });
  }

  async restore(id: number) {
    await this.ensureExists(id);
    return this.prisma.buyer.update({ where: { id }, data: { status: Status.ACTIVE } });
  }

  async remove(id: number) {
    await this.ensureExists(id);
    return this.prisma.buyer.delete({ where: { id } });
  }

  private async ensureExists(id: number) {
    const existing = await this.prisma.buyer.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Buyer not found');
  }
}

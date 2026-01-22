import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Status } from '@prisma/client';
import { CreateBuyerDto } from './dto/create-buyer.dto';
import { UpdateBuyerDto } from './dto/update-buyer.dto';

@Injectable()
export class BuyersService {
  constructor(private prisma: PrismaService) {}

  findAll(params: { search?: string; status?: Status }) {
    const search = params.search?.trim();
    const status = params.status ?? Status.ACTIVE;

    return this.prisma.buyer.findMany({
      where: {
        status,
        ...(search
          ? {
              OR: [
                { name: { contains: search, mode: 'insensitive' } },
                { email: { contains: search, mode: 'insensitive' } },
                { contact: { contains: search, mode: 'insensitive' } },
                { gstin: { contains: search, mode: 'insensitive' } },
                { location: { contains: search, mode: 'insensitive' } },
              ],
            }
          : {}),
      },
      orderBy: { createdAt: 'desc' },
    });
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


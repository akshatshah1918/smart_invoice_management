import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class PermissionsService {
  constructor(private prisma: PrismaService) {}

  async findAllGrouped() {
    const permissions = await this.prisma.permission.findMany({
      orderBy: { key: 'asc' },
    });
    const grouped: Record<string, typeof permissions> = {};
    for (const p of permissions) {
      const [module] = p.key.split('.');
      if (!grouped[module]) grouped[module] = [];
      grouped[module].push(p);
    }
    return grouped;
  }

  create(name: string, key: string) {
    return this.prisma.permission.create({ data: { name, key } });
  }

  async update(id: number, data: { name?: string; key?: string }) {
    await this.ensureExists(id);
    return this.prisma.permission.update({ where: { id }, data });
  }

  async remove(id: number) {
    await this.ensureExists(id);
    return this.prisma.permission.delete({ where: { id } });
  }

  private async ensureExists(id: number) {
    const p = await this.prisma.permission.findUnique({ where: { id } });
    if (!p) throw new NotFoundException('Permission not found');
  }
}


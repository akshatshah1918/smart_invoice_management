import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AssignPermissionsDto } from './dto/assign-permissions.dto';
import { UpdateRoleDto } from './dto/update-role.dto';

@Injectable()
export class RolesService {
  constructor(private prisma: PrismaService) { }

  findAll() {
    return this.prisma.role.findMany({
      include: {
        permissions: {
          include: { permission: true },
        },
      },
      orderBy: { id: 'asc' },
    });
  }

  async create(name: string, key: string) {
    return this.prisma.role.create({ data: { name, key } });
  }

  async update(id: number, dto: UpdateRoleDto) {
    await this.ensureExists(id);
    return this.prisma.role.update({ where: { id }, data: dto });
  }

  async remove(id: number) {
    await this.ensureExists(id);
    return this.prisma.role.delete({ where: { id } });
  }

  async setPermissions(id: number, dto: AssignPermissionsDto) {
    await this.ensureExists(id);
    await this.prisma.rolePermission.deleteMany({ where: { roleId: id } });
    if (dto.permissionIds.length > 0) {
      await this.prisma.rolePermission.createMany({
        data: dto.permissionIds.map((pid) => ({ roleId: id, permissionId: pid })),
      });
    }
    return this.prisma.role.findUnique({
      where: { id },
      include: { permissions: { include: { permission: true } } },
    });
  }

  async getStats() {
    const [totalRoles, totalUsers, totalPermissions, totalRolePermissions] =
      await Promise.all([
        this.prisma.role.count(),
        this.prisma.user.count(),
        this.prisma.permission.count(),
        this.prisma.rolePermission.count(),
      ]);
    return {
      totalRoles,
      totalUsers,
      avgPermissions:
        totalRoles > 0
          ? Math.round((totalRolePermissions / totalRoles) * 10) / 10
          : 0,
      totalPermissions,
    };
  }

  async findAllPaginated(page: number, limit: number) {
    page = Math.max(1, page);
    limit = Math.min(100, Math.max(1, limit));

    const where = {};
    const [data, total] = await Promise.all([
      this.prisma.role.findMany({
        where,
        include: {
          permissions: { include: { permission: true } },
          _count: { select: { users: true } },
        },
        orderBy: { id: 'asc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.role.count({ where }),
    ]);

    return {
      data,
      total,
      page,
      totalPages: Math.ceil(total / limit),
    };
  }

  private async ensureExists(id: number) {
    const role = await this.prisma.role.findUnique({ where: { id } });
    if (!role) throw new NotFoundException('Role not found');
  }
}


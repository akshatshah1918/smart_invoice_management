import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Status } from '@prisma/client';
import { CreateUserDto } from './dto/create-user.dto';
import { UpdateUserDto } from './dto/update-user.dto';
import { RequestUser } from '../auth/current-user.decorator';
import * as bcrypt from 'bcrypt';

@Injectable()
export class UsersService {
  constructor(private prisma: PrismaService) { }

  async getStats() {
    const [totalUsers, activeUsers, admins, employees] = await Promise.all([
      this.prisma.user.count(),
      this.prisma.user.count({ where: { status: Status.ACTIVE } }),
      this.prisma.user.count({
        where: { role: { key: { in: ['ADMIN', 'SUPER_ADMIN'] } } },
      }),
      this.prisma.user.count({
        where: { role: { key: 'EMPLOYEE' } },
      }),
    ]);
    return { totalUsers, activeUsers, admins, employees };
  }

  async findAll(params: { search?: string; status?: Status }) {
    const search = params.search?.trim();
    const status = params.status ?? Status.ACTIVE;

    return this.prisma.user.findMany({
      where: {
        status,
        ...(search
          ? {
            OR: [
              { email: { contains: search, mode: 'insensitive' } },
              { name: { contains: search, mode: 'insensitive' } },
              { role: { name: { contains: search, mode: 'insensitive' } } },
              { role: { key: { contains: search, mode: 'insensitive' } } },
            ],
          }
          : {}),
      },
      orderBy: { createdAt: 'desc' },
      include: { role: true },
    });
  }

  async findAllPaginated(params: {
    search?: string;
    status?: Status;
    page: number;
    limit: number;
  }) {
    const search = params.search?.trim();
    const status = params.status ?? Status.ACTIVE;
    const page = Math.max(1, params.page);
    const limit = Math.min(100, Math.max(1, params.limit));

    const where = {
      status,
      ...(search
        ? {
          OR: [
            { email: { contains: search, mode: 'insensitive' as const } },
            { name: { contains: search, mode: 'insensitive' as const } },
            { role: { name: { contains: search, mode: 'insensitive' as const } } },
            { role: { key: { contains: search, mode: 'insensitive' as const } } },
          ],
        }
        : {}),
    };

    const [data, total] = await Promise.all([
      this.prisma.user.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        include: { role: true },
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.user.count({ where }),
    ]);

    return {
      data,
      total,
      page,
      totalPages: Math.ceil(total / limit),
    };
  }

  private readonly PROTECTED_ROLE_KEYS = ['ADMIN', 'SUPER_ADMIN'];

  private async validateRoleAssignment(roleId: number | undefined, requester: RequestUser): Promise<number> {
    // If no roleId provided, default to EMPLOYEE
    if (!roleId) {
      const employeeRole = await this.prisma.role.findUnique({ where: { key: 'EMPLOYEE' } });
      if (!employeeRole) throw new BadRequestException('EMPLOYEE role not found in system');
      return employeeRole.id;
    }

    // If roleId is provided, check if it maps to a protected role
    const targetRole = await this.prisma.role.findUnique({ where: { id: roleId } });
    if (!targetRole) throw new BadRequestException('Invalid role ID');

    if (this.PROTECTED_ROLE_KEYS.includes(targetRole.key) && requester.role.key !== 'SUPER_ADMIN') {
      throw new ForbiddenException('Only SUPER_ADMIN can assign ADMIN or SUPER_ADMIN roles');
    }

    return roleId;
  }

  async create(dto: CreateUserDto, requester: RequestUser) {
    const exists = await this.prisma.user.findUnique({ where: { email: dto.email } });
    if (exists) throw new BadRequestException('Email already exists');

    const resolvedRoleId = await this.validateRoleAssignment(dto.roleId, requester);
    const passwordHash = await bcrypt.hash(dto.password, 10);

    return this.prisma.user.create({
      data: {
        name: dto.name,
        email: dto.email,
        password: passwordHash,
        department: dto.department,
        roleId: resolvedRoleId,
      },
      include: { role: true },
    });
  }

  async update(id: number, dto: UpdateUserDto, requester: RequestUser) {
    const existing = await this.prisma.user.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('User not found');

    let resolvedRoleId = dto.roleId;
    if (dto.roleId) {
      resolvedRoleId = await this.validateRoleAssignment(dto.roleId, requester);
    }

    const password = dto.password ? await bcrypt.hash(dto.password, 10) : undefined;
    return this.prisma.user.update({
      where: { id },
      data: {
        name: dto.name,
        email: dto.email,
        department: dto.department,
        roleId: resolvedRoleId,
        ...(password ? { password } : {}),
      },
      include: { role: true },
    });
  }

  async archive(id: number) {
    await this.ensureExists(id);
    return this.prisma.user.update({ where: { id }, data: { status: Status.ARCHIVED } });
  }

  async restore(id: number) {
    await this.ensureExists(id);
    return this.prisma.user.update({ where: { id }, data: { status: Status.ACTIVE } });
  }

  async remove(id: number) {
    await this.ensureExists(id);
    return this.prisma.user.delete({ where: { id } });
  }

  private async ensureExists(id: number) {
    const existing = await this.prisma.user.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('User not found');
  }
}


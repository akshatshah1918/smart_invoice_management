import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Status } from '@prisma/client';
import { CreateUserDto } from './dto/create-user.dto';
import { UpdateUserDto } from './dto/update-user.dto';
import * as bcrypt from 'bcrypt';

@Injectable()
export class UsersService {
  constructor(private prisma: PrismaService) {}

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

  async create(dto: CreateUserDto) {
    const exists = await this.prisma.user.findUnique({ where: { email: dto.email } });
    if (exists) throw new BadRequestException('Email already exists');
    const passwordHash = await bcrypt.hash(dto.password, 10);
    return this.prisma.user.create({
      data: {
        name: dto.name,
        email: dto.email,
        password: passwordHash,
        department: dto.department,
        roleId: dto.roleId,
      },
      include: { role: true },
    });
  }

  async update(id: number, dto: UpdateUserDto) {
    const existing = await this.prisma.user.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('User not found');

    const password = dto.password ? await bcrypt.hash(dto.password, 10) : undefined;
    return this.prisma.user.update({
      where: { id },
      data: {
        name: dto.name,
        email: dto.email,
        department: dto.department,
        roleId: dto.roleId,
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


import { Body, Controller, Delete, Get, Param, Patch, Post, Put, Query, UseGuards } from '@nestjs/common';
import { UsersService } from './users.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { PermissionsGuard } from '../rbac/permissions.guard';
import { Permissions } from '../rbac/permissions.decorator';
import { CurrentUser, RequestUser } from '../auth/current-user.decorator';
import { CreateUserDto } from './dto/create-user.dto';
import { UpdateUserDto } from './dto/update-user.dto';
import { Status } from '@prisma/client';

@UseGuards(JwtAuthGuard, PermissionsGuard)
@Controller('users')
export class UsersController {
  constructor(private users: UsersService) { }

  @Permissions('user.read')
  @Get('stats')
  getStats() {
    return this.users.getStats();
  }

  @Permissions('user.read')
  @Get()
  findAll(
    @Query('search') search?: string,
    @Query('status') status?: Status,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    if (page) {
      return this.users.findAllPaginated({
        search,
        status,
        page: Number(page),
        limit: Number(limit) || 10,
      });
    }
    return this.users.findAll({ search, status });
  }

  @Permissions('user.create')
  @Post()
  create(@Body() dto: CreateUserDto, @CurrentUser() requester: RequestUser) {
    return this.users.create(dto, requester);
  }

  @Permissions('user.update')
  @Put(':id')
  update(@Param('id') id: string, @Body() dto: UpdateUserDto, @CurrentUser() requester: RequestUser) {
    return this.users.update(Number(id), dto, requester);
  }

  @Permissions('user.archive')
  @Patch(':id/archive')
  archive(@Param('id') id: string) {
    return this.users.archive(Number(id));
  }

  @Permissions('user.restore')
  @Patch(':id/restore')
  restore(@Param('id') id: string) {
    return this.users.restore(Number(id));
  }

  @Permissions('user.delete')
  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.users.remove(Number(id));
  }
}


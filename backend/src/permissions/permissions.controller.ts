import { Body, Controller, Delete, Get, Param, Post, Put, UseGuards } from '@nestjs/common';
import { PermissionsService } from './permissions.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { PermissionsGuard } from '../rbac/permissions.guard';
import { Permissions } from '../rbac/permissions.decorator';

@UseGuards(JwtAuthGuard, PermissionsGuard)
@Controller('permissions')
export class PermissionsController {
  constructor(private permissions: PermissionsService) {}

  @Permissions('permission.read')
  @Get()
  findAll() {
    return this.permissions.findAllGrouped();
  }

  @Permissions('permission.create')
  @Post()
  create(@Body() body: { name: string; key: string }) {
    return this.permissions.create(body.name, body.key);
  }

  @Permissions('permission.update')
  @Put(':id')
  update(@Param('id') id: string, @Body() body: { name?: string; key?: string }) {
    return this.permissions.update(Number(id), body);
  }

  @Permissions('permission.delete')
  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.permissions.remove(Number(id));
  }
}


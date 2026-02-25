import { Body, Controller, Delete, Get, Param, Post, Put, Query, UseGuards } from '@nestjs/common';
import { RolesService } from './roles.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { PermissionsGuard } from '../rbac/permissions.guard';
import { Permissions } from '../rbac/permissions.decorator';
import { UpdateRoleDto } from './dto/update-role.dto';
import { AssignPermissionsDto } from './dto/assign-permissions.dto';

@UseGuards(JwtAuthGuard, PermissionsGuard)
@Controller('roles')
export class RolesController {
  constructor(private roles: RolesService) { }

  @Permissions('role.read')
  @Get('stats')
  getStats() {
    return this.roles.getStats();
  }

  @Permissions('role.read')
  @Get()
  findAll(@Query('page') page?: string, @Query('limit') limit?: string) {
    if (page && limit) {
      return this.roles.findAllPaginated(Number(page), Number(limit));
    }
    return this.roles.findAll();
  }

  @Permissions('role.create')
  @Post()
  create(@Body() body: { name: string; key: string }) {
    return this.roles.create(body.name, body.key);
  }

  @Permissions('role.update')
  @Put(':id')
  update(@Param('id') id: string, @Body() dto: UpdateRoleDto) {
    return this.roles.update(Number(id), dto);
  }

  @Permissions('role.delete')
  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.roles.remove(Number(id));
  }

  @Permissions('role.update')
  @Put(':id/permissions')
  setPermissions(@Param('id') id: string, @Body() dto: AssignPermissionsDto) {
    return this.roles.setPermissions(Number(id), dto);
  }
}


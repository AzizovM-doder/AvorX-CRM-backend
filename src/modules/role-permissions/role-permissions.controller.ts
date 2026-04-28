import { Controller, Get, Patch, Body, Param, UseGuards } from '@nestjs/common';
import { RolePermissionsService } from './role-permissions.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { Role } from '@prisma/client';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';

@ApiTags('Ҳуқуқҳои дастрасӣ')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('permissions')
export class RolePermissionsController {
  constructor(
    private readonly rolePermissionsService: RolePermissionsService,
  ) {}

  @Get('superadmin')
  @Roles(Role.SUPERADMIN)
  @ApiOperation({ summary: 'Дарёфти танзимоти дастрасӣ барои ҳамаи нақшҳо' })
  getAllPermissions() {
    return this.rolePermissionsService.getAllPermissions();
  }

  @Patch('superadmin/:role')
  @Roles(Role.SUPERADMIN)
  @ApiOperation({ summary: 'Навсозии ҳуқуқҳои дастрасӣ (саҳифаҳо) барои нақш' })
  updatePermissions(
    @Param('role') role: Role,
    @Body() body: { pages: string[] },
  ) {
    console.log(`Updating permissions for ${role}:`, body.pages);
    return this.rolePermissionsService.updateRolePermissions(role, body.pages);
  }
}

import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  UseGuards,
} from '@nestjs/common';
import { UsersService } from './users.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { UpdateProfileDto } from './dto/update-profile.dto';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { Role } from '@prisma/client';
import { RolePermissionsService } from '../role-permissions/role-permissions.service';

import { LimitsGuard } from '../subscriptions/guards/limits.guard';
import { CheckLimit } from '../subscriptions/decorators/check-limit.decorator';
import { LimitType } from '../subscriptions/constants/limits.constant';

@ApiTags('Корбарон')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard, LimitsGuard)
@Controller('users')
export class UsersController {
  constructor(
    private readonly usersService: UsersService,
    private readonly rolePermissionsService: RolePermissionsService,
  ) {}

  @Get('me')
  @ApiOperation({ summary: 'Дарёфти профили корбари ҷорӣ' })
  @ApiResponse({ status: 200, description: 'Профил бо муваффақият дарёфт шуд' })
  getProfile(@CurrentUser('userId') userId: string) {
    return this.usersService.getProfile(userId);
  }

  @Get('me/permissions')
  @ApiOperation({ summary: 'Дарёфти саҳифаҳои дастрас барои корбари ҷорӣ' })
  async getMyPermissions(@CurrentUser('role') role: Role) {
    const pages = await this.rolePermissionsService.getPermissionsForRole(role);
    return { pages };
  }

  @Patch('me')
  @ApiOperation({ summary: 'Навсозии профил (телефон, парол, ном)' })
  @ApiResponse({ status: 200, description: 'Профил бо муваффақият нав шуд' })
  @ApiResponse({
    status: 409,
    description: 'Ин рақами телефон аллакай банд аст',
  })
  updateProfile(
    @CurrentUser('userId') userId: string,
    @Body() dto: UpdateProfileDto,
  ) {
    return this.usersService.updateProfile(userId, dto);
  }

  @Get('staff')
  @Roles(Role.SUPERADMIN, Role.MANAGER)
  @ApiOperation({ summary: 'Дарёфти рӯйхати кормандони мағоза' })
  getStaff(@CurrentUser('storeId') storeId: string) {
    return this.usersService.findByStore(storeId);
  }

  @Post('staff')
  @Roles(Role.SUPERADMIN, Role.MANAGER)
  @CheckLimit(LimitType.USERS)
  @ApiOperation({ summary: 'Илова кардани корманди нав' })
  createStaff(@CurrentUser('storeId') storeId: string, @Body() data: any) {
    return this.usersService.createStaff(storeId, data);
  }

  @Delete('staff/:id')
  @Roles(Role.SUPERADMIN, Role.MANAGER)
  @ApiOperation({ summary: 'Нобуд кардани корманд' })
  removeStaff(
    @CurrentUser('storeId') storeId: string,
    @Param('id') id: string,
  ) {
    return this.usersService.removeStaff(id, storeId);
  }
}

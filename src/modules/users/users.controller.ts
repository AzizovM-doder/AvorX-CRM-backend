import { Controller, Get, Post, Body, Patch, Param, Delete, UseGuards } from '@nestjs/common';
import { UsersService } from './users.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { UpdateProfileDto } from './dto/update-profile.dto';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth } from '@nestjs/swagger';
import { RolesGuard } from '../auth/guards/roles.guard';
import { RequireRole } from '../auth/decorators/roles.decorator';
import { Role } from '@prisma/client';

@ApiTags('Users')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('users')
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Get('me')
  @ApiOperation({ summary: 'Получить профиль текущего пользователя' })
  @ApiResponse({ status: 200, description: 'Профиль успешно получен' })
  getProfile(@CurrentUser('userId') userId: string) {
    return this.usersService.getProfile(userId);
  }

  @Patch('me')
  @ApiOperation({ summary: 'Обновить профиль (номер телефона, пароль, имя)' })
  @ApiResponse({ status: 200, description: 'Профиль успешно обновлен' })
  @ApiResponse({ status: 409, description: 'Номер телефона уже занят' })
  updateProfile(
    @CurrentUser('userId') userId: string,
    @Body() dto: UpdateProfileDto,
  ) {
    return this.usersService.updateProfile(userId, dto);
  }

  @Get('staff')
  @RequireRole(Role.SUPERADMIN, Role.MANAGER)
  @ApiOperation({ summary: 'Получить список сотрудников магазина' })
  getStaff(@CurrentUser('storeId') storeId: string) {
    return this.usersService.findByStore(storeId);
  }

  @Post('staff')
  @RequireRole(Role.SUPERADMIN, Role.MANAGER)
  @ApiOperation({ summary: 'Добавить нового сотрудника' })
  createStaff(@CurrentUser('storeId') storeId: string, @Body() data: any) {
    return this.usersService.createStaff(storeId, data);
  }

  @Delete('staff/:id')
  @RequireRole(Role.SUPERADMIN, Role.MANAGER)
  @ApiOperation({ summary: 'Удалить сотрудника' })
  removeStaff(@CurrentUser('storeId') storeId: string, @Param('id') id: string) {
    return this.usersService.removeStaff(id, storeId);
  }
}

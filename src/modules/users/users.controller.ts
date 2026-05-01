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
import { TelegramService } from '../telegram/telegram.service';
import { ConfigService } from '@nestjs/config';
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
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('users')
export class UsersController {
  constructor(
    private readonly usersService: UsersService,
    private readonly rolePermissionsService: RolePermissionsService,
    private readonly telegramService: TelegramService,
    private readonly configService: ConfigService,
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
    try {
      if (!role) {
        console.warn('GetPermissions: Role is missing in request user');
        return { pages: [] };
      }
      const pages = await this.rolePermissionsService.getPermissionsForRole(role);
      return { pages };
    } catch (error) {
      console.error('GetPermissions Error:', error);
      throw error; // Still throw to see it in Global Filter, but now we have more logs
    }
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
  @ApiOperation({ summary: 'Дарёфти рӯйхати кормандон' })
  getStaff(
    @CurrentUser('storeId') storeId: string,
    @CurrentUser() user: any,
  ) {
    const userRole = user?.role;
    if (userRole === 'SUPERADMIN') {
      return this.usersService.findAll();
    }
    return this.usersService.findByStore(storeId);
  }

  @Post('staff')
  @Roles(Role.SUPERADMIN, Role.MANAGER)
  @UseGuards(LimitsGuard)
  @CheckLimit(LimitType.USERS)
  @ApiOperation({ summary: 'Илова кардани корманди нав' })
  createStaff(
    @CurrentUser('storeId') currentStoreId: string,
    @CurrentUser() user: any,
    @Body() data: any
  ) {
    const userRole = user?.role;
    const storeId = userRole === 'SUPERADMIN' ? (data.storeId || currentStoreId) : currentStoreId;
    if (!storeId) {
      throw new Error('storeId is required to assign a seller to a store.');
    }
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

  @Get('managed-sellers')
  @Roles(Role.MANAGER)
  @ApiOperation({
    summary: 'Рӯйхати ҳамаи фурӯшандагони таҳти идора',
    description: 'Дарёфти рӯйхати фурӯшандагон аз ҳамаи мағозаҳои таҳти идораи менеҷери ҷорӣ.',
  })
  @ApiResponse({
    status: 200,
    description: 'Рӯйхати фурӯшандагон муваффақона дарёфт шуд',
  })
  getManagedSellers(@CurrentUser('userId') userId: string) {
    return this.usersService.findManagedSellers(userId);
  }

  @Patch('sellers/:id/move')
  @Roles(Role.MANAGER)
  @ApiOperation({
    summary: 'Иваз кардани мағозаи фурӯшанда',
    description: 'Гузаронидани фурӯшанда аз як мағоза ба мағозаи дигаре, ки таҳти идораи ҳамон менеҷер аст.',
  })
  @ApiResponse({
    status: 200,
    description: 'Фурӯшанда муваффақона ба мағозаи нав гузаронида шуд',
  })
  @ApiResponse({
    status: 403,
    description: 'Шумо ҳуқуқи идоракунии ин фурӯшанда ё мағозаро надоред',
  })
  moveSeller(
    @Param('id') id: string,
    @CurrentUser('userId') userId: string,
    @Body('storeId') storeId: string,
  ) {
    return this.usersService.moveSeller(id, storeId, userId);
  }

  @Get('telegram-link')
  @ApiOperation({ summary: 'Дарёфти токен барои пайвастшавӣ ба Telegram' })
  async getTelegramLink(@CurrentUser('userId') userId: string) {
    const token = await this.telegramService.generateLinkingToken(userId);
    const botName = this.configService.get('TELEGRAM_BOT_NAME') || 'AvorXBot';
    console.log('Generating Telegram Link for bot:', botName);
    return {
      token,
      botUrl: `https://t.me/${botName}?start=${token}`,
    };
  }
}

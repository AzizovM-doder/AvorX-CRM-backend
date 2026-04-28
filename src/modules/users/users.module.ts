import { Module } from '@nestjs/common';
import { UsersService } from './users.service';
import { UsersController } from './users.controller';

import { RolePermissionsModule } from '../role-permissions/role-permissions.module';
import { TelegramModule } from '../telegram/telegram.module';

@Module({
  imports: [RolePermissionsModule, TelegramModule],
  controllers: [UsersController],
  providers: [UsersService],
  exports: [UsersService],
})
export class UsersModule {}

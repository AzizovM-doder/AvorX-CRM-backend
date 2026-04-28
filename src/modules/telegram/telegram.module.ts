import { Module } from '@nestjs/common';
import { TelegrafModule } from 'nestjs-telegraf';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TelegramService } from './telegram.service';
import { TelegramUpdate } from './telegram.update';
import { TelegramJobsService } from './telegram-jobs.service';

@Module({
  imports: [
    TelegrafModule.forRootAsync({
      imports: [ConfigModule],
      useFactory: (configService: ConfigService) => ({
        token: configService.get<string>('TELEGRAM_BOT_TOKEN')!,
        include: [TelegramModule],
      }),
      inject: [ConfigService],
    }),
  ],
  providers: [TelegramService, TelegramUpdate, TelegramJobsService],
  exports: [TelegramService],
})
export class TelegramModule {}

import { Controller, Get } from '@nestjs/common';
import { AppService } from './app.service';
import { ApiTags, ApiOperation, ApiResponse } from '@nestjs/swagger';

@ApiTags('Система')
@Controller()
export class AppController {
  constructor(private readonly appService: AppService) {}

  @Get()
  @ApiOperation({ summary: 'Санҷиши ҳолати система' })
  @ApiResponse({ status: 200, description: 'Система фаъол аст' })
  getHello(): string {
    return this.appService.getHello();
  }
}

import {
  Controller,
  Get,
  Param,
  Query,
  UseGuards,
  Post,
  Body,
  Request,
  Sse,
  MessageEvent,
} from '@nestjs/common';
import { AIAnalyticsService } from './ai-analytics.service';
import { Observable, from } from 'rxjs';
import { map } from 'rxjs/operators';
import {
  ApiTags,
  ApiOperation,
  ApiBearerAuth,
  ApiResponse,
} from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { AIChatDto } from './dto/chat.dto';

@ApiTags('AI Analytics')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('ai-analytics')
export class AIAnalyticsController {
  constructor(private readonly aiService: AIAnalyticsService) {}

  @ApiOperation({
    summary: 'Пешгӯии фурӯш барои маҳсулоти мушаххас',
    description:
      'Бо истифода аз алгоритмҳои математикӣ фурӯши эҳтимолиро барои рӯзҳои наздик ҳисоб мекунад.',
  })
  @ApiResponse({
    status: 200,
    description: 'Пешгӯӣ бо муваффақият ҳисоб карда шуд',
  })
  @Get('forecast/:productId')
  async getForecast(
    @Param('productId') productId: string,
    @Query('storeId') storeId: string,
    @Query('days') days?: number,
  ) {
    return this.aiService.predictSales(storeId, productId, days || 7);
  }

  @ApiOperation({
    summary: 'Ҳолати захираҳо ва пешгӯии тамомшавии мол',
    description:
      'Маҳсулоте, ки эҳтимоли тамомшавиашон дар 10 рӯзи оянда ҳаст, нишон медиҳад.',
  })
  @ApiResponse({ status: 200, description: 'Рӯйхати маҳсулоти хатарнок' })
  @Get('inventory-health')
  async getInventoryHealth(@Query('storeId') storeId: string) {
    return this.aiService.getInventoryHealth(storeId);
  }

  @ApiOperation({
    summary: 'Хулосаи тиҷоратӣ бо ёрии AI (Gemini)',
    description:
      'Аз AI Gemini хоҳиш мекунад, ки метрикаҳои мағозаро таҳлил карда, маслиҳати касбӣ диҳад.',
  })
  @ApiResponse({ status: 200, description: 'Хулосаи AI таҳия шуд' })
  @Get('summary')
  async getSummary(@Query('storeId') storeId: string) {
    return this.aiService.getPerformanceSummary(storeId);
  }

  @ApiOperation({
    summary: 'Чат бо AI дар бораи маълумоти мағоза',
    description:
      'Имкон медиҳад, ки ба AI саволҳои озод дар бораи фурӯш, анбор ва фаъолияти мағоза дода шавад.',
  })
  @ApiResponse({ status: 200, description: 'Ҷавоби AI' })
  @Post('chat')
  async chat(@Body() dto: AIChatDto, @Request() req: any) {
    return this.aiService.chat(dto.storeId, dto.message, req.user?.role);
  }

  @ApiOperation({ summary: 'Тавлиди тавсифи маҳсулот' })
  @ApiResponse({ status: 200, description: 'Тавсифи тавлидшуда' })
  @Post('generate-description')
  async generateDescription(@Body('name') name: string) {
    return this.aiService.generateProductDescription(name);
  }

  @ApiOperation({ summary: 'System overview for SuperAdmin' })
  @ApiResponse({ status: 200, description: 'System-wide stats' })
  @Get('system-overview')
  async getSystemOverview() {
    return this.aiService.getSystemOverview();
  }

  @ApiOperation({ summary: 'SuperAdmin AI chat with full system context' })
  @ApiResponse({
    status: 200,
    description: 'AI response with enterprise context',
  })
  @Post('system-chat')
  async systemChat(@Body('message') message: string) {
    return this.aiService.superAdminChat(message);
  }

  @ApiOperation({ summary: 'Semantic search for products' })
  @Post('semantic-search')
  async semanticSearch(@Body('storeId') storeId: string, @Body('query') query: string) {
    return this.aiService.semanticSearch(storeId, query);
  }

  @ApiOperation({ summary: 'Global AI chat for managers' })
  @Post('global-chat')
  async globalChat(@Body('message') message: string, @Request() req: any) {
    return this.aiService.globalManagerChat(req.user.userId, message);
  }

  @Sse('stream')
  @ApiOperation({ summary: 'Streaming AI chat' })
  streamChat(
    @Query('storeId') storeId: string,
    @Query('message') message: string,
    @Query('model') model: string,
    @Request() req: any
  ): Observable<MessageEvent> {
    return from(this.aiService.streamChat(storeId, message, req.user?.role, model)).pipe(
      map((chunk) => ({ data: chunk } as MessageEvent))
    );
  }
}

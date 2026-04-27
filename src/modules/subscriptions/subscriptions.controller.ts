import {
  Controller,
  Get,
  Post,
  Body,
  UseGuards,
  Request,
} from '@nestjs/common';
import { SubscriptionsService } from './subscriptions.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import {
  ApiTags,
  ApiOperation,
  ApiBearerAuth,
  ApiResponse,
} from '@nestjs/swagger';
import { ActivateSubscriptionDto } from './dto/subscription.dto';

import { CurrentUser, type UserPayload } from '../auth/decorators/current-user.decorator';

@ApiTags('Subscriptions')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('subscriptions')
export class SubscriptionsController {
  constructor(private readonly subscriptionsService: SubscriptionsService) {}

  @Get('current')
  @ApiOperation({ summary: 'Маълумот дар бораи обунаи ҷорӣ' })
  @ApiResponse({
    status: 200,
    description: 'Ҳолати обуна ва дастрасӣ ба функсияҳо',
  })
  async getCurrent(@CurrentUser() user: UserPayload) {
    const sub = await this.subscriptionsService.getActiveSubscription(
      user.userId,
    );
    const features = await this.subscriptionsService.getUserFeatureAccess(
      user.userId,
    );

    return {
      subscription: sub,
      features: features,
    };
  }

  @Post('activate-mock')
  @ApiOperation({ summary: 'Фаъолсозии обуна (Тестӣ)' })
  @ApiResponse({ status: 201, description: 'Обуна муваффақона фаъол шуд' })
  async activateMock(@CurrentUser() user: UserPayload, @Body() body: ActivateSubscriptionDto) {
    return this.subscriptionsService.createSubscription(
      user.userId,
      body.tier,
      body.days,
    );
  }
}

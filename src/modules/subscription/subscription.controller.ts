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
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { SubscriptionService } from './subscription.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';

@ApiTags('Subscription Plans')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('subscriptions/plans')
export class SubscriptionController {
  constructor(private readonly subscriptionService: SubscriptionService) {}

  @Post()
  @Roles('SUPERADMIN')
  @ApiOperation({ summary: 'Create a new subscription plan (SuperAdmin only)' })
  createPlan(@Body() body: any) {
    return this.subscriptionService.createPlan(body);
  }

  @Get()
  @Roles('SUPERADMIN', 'MANAGER', 'SELLER') // Everyone can see plans
  @ApiOperation({ summary: 'Get all subscription plans' })
  findAllPlans() {
    return this.subscriptionService.findAllPlans();
  }

  @Patch(':id')
  @Roles('SUPERADMIN')
  @ApiOperation({ summary: 'Update a subscription plan (SuperAdmin only)' })
  updatePlan(@Param('id') id: string, @Body() body: any) {
    return this.subscriptionService.updatePlan(id, body);
  }

  @Delete(':id')
  @Roles('SUPERADMIN')
  @ApiOperation({ summary: 'Delete a subscription plan (SuperAdmin only)' })
  deletePlan(@Param('id') id: string) {
    return this.subscriptionService.deletePlan(id);
  }
}

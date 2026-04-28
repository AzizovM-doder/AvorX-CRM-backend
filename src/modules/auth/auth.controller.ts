import {
  Controller,
  Post,
  Body,
  HttpCode,
  HttpStatus,
  Get,
  UseGuards,
} from '@nestjs/common';
import { AuthService } from './auth.service';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { LoginDto, RegisterDto } from './dto/auth.dto';
import { JwtAuthGuard } from './guards/jwt-auth.guard';
import { CurrentUser } from './decorators/current-user.decorator';
import { SkipSubscriptionCheck } from '../subscriptions/decorators/skip-subscription.decorator';

@ApiTags('Аутентификатсия')
@SkipSubscriptionCheck()
@Controller('auth')
export class AuthController {
  constructor(private authService: AuthService) {}

  @HttpCode(HttpStatus.OK)
  @Post('login')
  @ApiOperation({ summary: 'Воридшавӣ ба система (JWT)' })
  @ApiResponse({ status: 200, description: 'Муваффақона ворид шуд' })
  @ApiResponse({ status: 401, description: 'Маълумоти нодуруст' })
  login(@Body() loginDto: LoginDto) {
    return this.authService.login(loginDto.phone, loginDto.pass);
  }

  @Post('register')
  @ApiOperation({ summary: 'Бақайдгирии корбари нав' })
  @ApiResponse({ status: 201, description: 'Корбар муваффақона сабт шуд' })
  register(@Body() registerDto: RegisterDto) {
    return this.authService.register(registerDto);
  }

  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @Get('profile')
  @ApiOperation({ summary: 'Гирифтани маълумоти корбари ҷорӣ' })
  getProfile(@CurrentUser('userId') userId: string) {
    return this.authService.getProfile(userId);
  }

  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @Get('telegram-token')
  @ApiOperation({ summary: 'Таҳияи токен барои Telegram Bot' })
  generateTelegramToken(@CurrentUser('userId') userId: string) {
    return this.authService.generateTelegramToken(userId);
  }
}

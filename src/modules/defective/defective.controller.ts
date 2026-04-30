import { Controller, Get, Post, Body, UseGuards, BadRequestException } from '@nestjs/common';
import { DefectiveService } from './defective.service';
import { CreateDefectiveDto } from './dto/defective.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Role } from '@prisma/client';
import { ApiTags, ApiOperation, ApiBearerAuth, ApiResponse } from '@nestjs/swagger';

@ApiTags('Молҳои корношоям')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('defective')
export class DefectiveController {
  constructor(private readonly defectiveService: DefectiveService) {}

  @Post()
  @Roles(Role.MANAGER, Role.SELLER)
  @ApiOperation({
    summary: 'Сабти маҳсулоти корношоям',
    description:
      'Маҳсулоти вайроншударо ба рӯйхати корношоямҳо гузаронидан. Миқдор аз анбор кам карда мешавад. Сабаб ҳатмист.',
  })
  @ApiResponse({ status: 201, description: 'Маҳсулоти корношоям муваффақона сабт шуд' })
  @ApiResponse({ status: 400, description: 'Миқдор аз анбор зиёд аст ё маҳсулот ёфт нашуд' })
  create(
    @CurrentUser('storeId') storeId: string,
    @CurrentUser('userId') reportedBy: string,
    @Body() dto: CreateDefectiveDto,
  ) {
    if (!storeId) {
      throw new BadRequestException('Мағоза муайян нашудааст');
    }
    return this.defectiveService.create(reportedBy, dto, storeId);
  }

  @Get()
  @Roles(Role.MANAGER, Role.SELLER)
  @ApiOperation({
    summary: 'Рӯйхати молҳои корношоям',
    description: 'Ҳамаи маҳсулоти корношоями мағозаи ҷориро бар мегардонад.',
  })
  @ApiResponse({ status: 200, description: 'Рӯйхати молҳои корношоям' })
  findAll(@CurrentUser('storeId') storeId: string) {
    return this.defectiveService.findAll(storeId);
  }
}

import { Controller, Get, Query, Res, UseGuards } from '@nestjs/common';
import { ReportsService } from './reports.service';
import type { Response } from 'express';
import {
  ApiTags,
  ApiOperation,
  ApiBearerAuth,
  ApiResponse,
  ApiQuery,
} from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { Role } from '@prisma/client';

import { CurrentUser } from '../auth/decorators/current-user.decorator';

@ApiTags('Reports')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('reports')
export class ReportsController {
  constructor(private readonly reportsService: ReportsService) {}

  @Get('transactions/csv')
  @Roles(Role.SUPERADMIN, Role.MANAGER)
  @ApiOperation({ summary: 'Экспорти таърихи транзаксияҳо ба CSV' })
  @ApiQuery({ name: 'startDate', type: String })
  @ApiQuery({ name: 'endDate', type: String })
  @ApiResponse({
    status: 200,
    description: 'Файли CSV бо муваффақият омода шуд',
  })
  async exportCsv(
    @CurrentUser('storeId') storeId: string,
    @Query('startDate') startDate: string,
    @Query('endDate') endDate: string,
    @Res() res: Response,
  ) {
    const stream = await this.reportsService.generateTransactionsCsv(storeId, {
      startDate,
      endDate,
    });

    res.setHeader('Content-Type', 'text/csv');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="transactions-${storeId}-${new Date().toISOString()}.csv"`,
    );

    (stream as any).pipe(res);
  }

  @Get('daily-summary/pdf')
  @Roles(Role.SUPERADMIN, Role.MANAGER)
  @ApiOperation({ summary: 'Генератсияи ҳисоботи рӯзона ба PDF' })
  @ApiQuery({ name: 'date', type: String })
  @ApiResponse({
    status: 200,
    description: 'Ҳисоботи PDF бо муваффақият омода шуд',
  })
  async exportDailyPdf(
    @CurrentUser('storeId') storeId: string,
    @Query('date') date: string,
    @Res() res: Response,
  ) {
    const pdfDoc = await this.reportsService.generateDailyReportPdf(
      storeId,
      new Date(date),
    );

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="daily-report-${date}.pdf"`,
    );

    pdfDoc.pipe(res);
    pdfDoc.end();
  }
}

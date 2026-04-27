import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../common/prisma/prisma.service';
import * as fastCsv from 'fast-csv';
import * as PdfPrinter from 'pdfmake';
import { TDocumentDefinitions } from 'pdfmake/interfaces';
import { Stream } from 'stream';

interface TransactionFilter {
  startDate?: string;
  endDate?: string;
}

@Injectable()
export class ReportsService {
  constructor(private prisma: PrismaService) {}

  async generateTransactionsCsv(
    storeId: string,
    filters: TransactionFilter,
  ): Promise<Stream> {
    const transactions = await this.prisma.transaction.findMany({
      where: {
        storeId,
        createdAt: {
          gte: filters.startDate ? new Date(filters.startDate) : undefined,
          lte: filters.endDate ? new Date(filters.endDate) : undefined,
        },
      },
      include: {
        seller: { select: { name: true } },
        customer: { select: { name: true } },
      },
      orderBy: { createdAt: 'desc' },
    });

    const csvStream = fastCsv.format({ headers: true });

    transactions.forEach((tx) => {
      csvStream.write({
        ID: tx.id,
        Date: tx.createdAt.toISOString(),
        Type: tx.type,
        'Payment Method': tx.paymentMethod,
        Amount: Number(tx.totalAmount),
        Seller: tx.seller?.name || 'Unknown',
        Customer: tx.customer?.name || 'Walk-in',
        Note: tx.note || '',
      });
    });

    csvStream.end();
    return csvStream;
  }

  async generateDailyReportPdf(
    storeId: string,
    date: Date,
  ): Promise<PDFKit.PDFDocument> {
    const startOfDay = new Date(date);
    startOfDay.setHours(0, 0, 0, 0);
    const endOfDay = new Date(date);
    endOfDay.setHours(23, 59, 59, 999);

    const store = await this.prisma.store.findUnique({
      where: { id: storeId },
    });

    const transactions = await this.prisma.transaction.findMany({
      where: {
        storeId,
        createdAt: { gte: startOfDay, lte: endOfDay },
      },
    });

    const totalSales = transactions
      .filter((t) => t.type === 'SALE')
      .reduce((sum, t) => sum + Number(t.totalAmount), 0);

    const totalReturns = transactions
      .filter((t) => t.type === 'RETURN')
      .reduce((sum, t) => sum + Number(t.totalAmount), 0);

    const fonts = {
      Roboto: {
        normal: 'Helvetica',
        bold: 'Helvetica-Bold',
        italics: 'Helvetica-Oblique',
        bolditalics: 'Helvetica-BoldOblique',
      },
    };

    const printer = new (PdfPrinter as any)(fonts);

    const docDefinition: TDocumentDefinitions = {
      content: [
        {
          text: `Daily Sales Report: ${store?.name || 'Unknown Store'}`,
          style: 'header',
        },
        { text: `Date: ${date.toLocaleDateString()}`, style: 'subheader' },
        { text: '\n' },
        {
          table: {
            widths: ['*', 'auto'],
            body: [
              [
                'Total Sales',
                { text: `${totalSales.toFixed(2)} TJS`, bold: true },
              ],
              [
                'Total Returns',
                { text: `${totalReturns.toFixed(2)} TJS`, color: 'red' },
              ],
              [
                'Net Revenue',
                {
                  text: `${(totalSales - totalReturns).toFixed(2)} TJS`,
                  bold: true,
                  fontSize: 14,
                },
              ],
            ],
          },
        },
        { text: '\nTransaction Summary', style: 'subheader' },
        {
          table: {
            headerRows: 1,
            widths: ['auto', '*', 'auto', 'auto'],
            body: [
              ['Time', 'Type', 'Method', 'Amount'],
              ...transactions.map((t) => [
                t.createdAt.toLocaleTimeString(),
                t.type,
                t.paymentMethod,
                Number(t.totalAmount).toFixed(2),
              ]),
            ],
          },
        },
      ],
      styles: {
        header: { fontSize: 18, bold: true, marginBottom: 10 },
        subheader: { fontSize: 14, bold: true, marginTop: 10, marginBottom: 5 },
      },
    };

    return printer.createPdfKitDocument(docDefinition);
  }
}

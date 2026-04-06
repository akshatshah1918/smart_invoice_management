import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Put,
  Query,
  Res,
  UseGuards,
  BadRequestException,
} from '@nestjs/common';
import { Response } from 'express';
import { InvoicesService } from './invoices.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { PermissionsGuard } from '../rbac/permissions.guard';
import { Permissions } from '../rbac/permissions.decorator';
import { CreateInvoiceDto } from './dto/create-invoice.dto';
import { UpdateInvoiceDto } from './dto/update-invoice.dto';
import { AddPaymentDto } from './dto/add-payment.dto';
import { InvoiceStatus, PaymentType } from '@prisma/client';

@UseGuards(JwtAuthGuard, PermissionsGuard)
@Controller('invoices')
export class InvoicesController {
  constructor(private readonly invoices: InvoicesService) {}

  // GET /invoices/kpis
  @Permissions('invoice.read')
  @Get('kpis')
  getKpis() {
    return this.invoices.getKpis();
  }

  // GET /invoices/orders-analytics
  @Permissions('invoice.read')
  @Get('orders-analytics')
  getOrdersAnalytics() {
    return this.invoices.getOrdersAnalytics();
  }

  // GET /invoices
  @Permissions('invoice.read')
  @Get()
  findAll(
    @Query('search') search?: string,
    @Query('status') status?: InvoiceStatus,
    @Query('paymentType') paymentType?: PaymentType,
    @Query('dateFrom') dateFrom?: string,
    @Query('dateTo') dateTo?: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
    @Query('sortBy') sortBy?: string,
    @Query('sortDir') sortDir?: 'asc' | 'desc',
  ) {
    return this.invoices.findAll({
      search,
      status,
      paymentType,
      dateFrom,
      dateTo,
      page: page ? Number(page) : undefined,
      limit: limit ? Number(limit) : undefined,
      sortBy,
      sortDir,
    });
  }

  // GET /invoices/:id
  @Permissions('invoice.read')
  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.invoices.findOne(Number(id));
  }

  // POST /invoices
  @Permissions('invoice.create')
  @Post()
  create(@Body() dto: CreateInvoiceDto) {
    return this.invoices.create(dto);
  }

  // PATCH /invoices/:id
  @Permissions('invoice.update')
  @Patch(':id')
  update(@Param('id') id: string, @Body() dto: UpdateInvoiceDto) {
    return this.invoices.update(Number(id), dto);
  }

  // POST /invoices/:id/finalize
  @Permissions('invoice.update')
  @Post(':id/finalize')
  finalize(@Param('id') id: string) {
    return this.invoices.finalize(Number(id));
  }

  // POST /invoices/:id/mark-paid
  @Permissions('invoice.update')
  @Post(':id/mark-paid')
  markPaid(@Param('id') id: string) {
    return this.invoices.markFullyPaid(Number(id));
  }

  // POST /invoices/:id/payments
  @Permissions('invoice.update')
  @Post(':id/payments')
  addPayment(@Param('id') id: string, @Body() dto: AddPaymentDto) {
    return this.invoices.addPayment(Number(id), dto);
  }

  // GET /invoices/:id/payments
  @Permissions('invoice.read')
  @Get(':id/payments')
  getPayments(@Param('id') id: string) {
    return this.invoices.getPayments(Number(id));
  }

  // DELETE /invoices/:id
  @Permissions('invoice.delete')
  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.invoices.remove(Number(id));
  }

  // GET /invoices/:id/pdf  — returns a real PDF via Puppeteer
  @Permissions('invoice.read')
  @Get(':id/pdf')
  async getPdf(@Param('id') id: string, @Res() res: Response) {
    const pdfBuffer = await this.invoices.generatePdfBuffer(Number(id));
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `inline; filename="Invoice-${id}.pdf"`);
    res.send(pdfBuffer);
  }

  // POST /invoices/:id/email
  @Permissions('invoice.read')
  @Post(':id/email')
  async sendEmail(
    @Param('id') id: string,
    @Body('to') to: string,
    @Body('subject') subject: string,
    @Body('body') body: string,
  ) {
    if (!to || !subject) throw new BadRequestException('To and Subject are required');
    await this.invoices.sendEmail(Number(id), to, subject, body);
    return { success: true, message: 'Email sent successfully' };
  }
}

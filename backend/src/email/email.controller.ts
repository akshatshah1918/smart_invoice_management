import { Controller, Post, Body, HttpCode, HttpStatus, UseGuards } from '@nestjs/common';
import { EmailService } from './email.service';
import { SendInvoiceDto } from './dto/send-invoice.dto';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { InvoicesService } from '../invoices/invoices.service';

@Controller('email')
@UseGuards(JwtAuthGuard)
export class EmailController {
  constructor(
    private readonly emailService: EmailService,
    private readonly invoicesService: InvoicesService,
  ) {}

  @Post('send-invoice')
  @HttpCode(HttpStatus.OK)
  async sendInvoice(@Body() sendInvoiceDto: SendInvoiceDto) {
    let pdfBuffer: Buffer | undefined = undefined;
    if (sendInvoiceDto.invoiceId) {
      pdfBuffer = await this.invoicesService.generatePdfBuffer(sendInvoiceDto.invoiceId);
    }
    
    await this.emailService.sendInvoiceEmail(sendInvoiceDto, pdfBuffer);
    return {
      success: true,
      message: 'Email sent successfully with PDF attachment',
    };
  }
}

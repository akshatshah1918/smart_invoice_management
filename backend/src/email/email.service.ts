import { Injectable, Logger, InternalServerErrorException } from '@nestjs/common';
import { MailerService } from '@nestjs-modules/mailer';
import { SendInvoiceDto } from './dto/send-invoice.dto';

@Injectable()
export class EmailService {
  private readonly logger = new Logger(EmailService.name);

  constructor(private readonly mailerService: MailerService) {}

  async sendInvoiceEmail(payload: SendInvoiceDto, pdfBuffer?: Buffer): Promise<void> {
    const { to, subject, message, buyerName, invoiceNumber, invoiceTotal, dueDate } = payload;

    // Replace placeholders in the plain text message
    let parsedMessage = message
      .replace(/{{buyerName}}/g, buyerName)
      .replace(/{{invoiceNumber}}/g, invoiceNumber)
      .replace(/{{invoiceTotal}}/g, invoiceTotal.toString())
      .replace(/{{dueDate}}/g, dueDate);

    // Format the currency nicely
    const formatCurrency = new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      maximumFractionDigits: 2,
    }).format(invoiceTotal);

    const htmlTemplate = `
      <!DOCTYPE html>
      <html>
        <head>
          <meta charset="utf-8">
          <style>
            body {
              font-family: 'Inter', 'Helvetica Neue', Helvetica, Arial, sans-serif;
              background-color: #f8fafc;
              color: #334155;
              padding: 20px;
              margin: 0;
            }
            .container {
              max-width: 600px;
              margin: 0 auto;
              background-color: #ffffff;
              border-radius: 12px;
              overflow: hidden;
              box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.1), 0 2px 4px -1px rgba(0, 0, 0, 0.06);
            }
            .header {
              background: linear-gradient(135deg, #6366f1 0%, #4f46e5 100%);
              color: white;
              padding: 30px 40px;
              text-align: center;
            }
            .header h1 {
              margin: 0;
              font-size: 24px;
              font-weight: 600;
              letter-spacing: -0.5px;
            }
            .content {
              padding: 40px;
              font-size: 16px;
              line-height: 1.6;
            }
            .invoice-details {
              background-color: #f1f5f9;
              border-radius: 8px;
              padding: 24px;
              margin: 30px 0;
              border-left: 4px solid #6366f1;
            }
            .detail-row {
              display: flex;
              justify-content: space-between;
              margin-bottom: 12px;
            }
            .detail-row:last-child {
              margin-bottom: 0;
              padding-top: 12px;
              border-top: 1px solid #e2e8f0;
              font-weight: 600;
              color: #0f172a;
            }
            .label {
              color: #64748b;
              font-size: 14px;
            }
            .value {
              font-weight: 500;
            }
            .footer {
              background-color: #f8fafc;
              padding: 24px;
              text-align: center;
              color: #94a3b8;
              font-size: 14px;
              border-top: 1px solid #e2e8f0;
            }
            .btn {
              display: inline-block;
              background-color: #4f46e5;
              color: white;
              text-decoration: none;
              padding: 12px 24px;
              border-radius: 6px;
              font-weight: 500;
              margin-top: 10px;
            }
          </style>
        </head>
        <body>
          <div class="container">
            <div class="header">
              <h1>Invoice from Smart ERP</h1>
            </div>
            <div class="content">
              <p>Dear <strong>${buyerName}</strong>,</p>
              
              <p>Please find the details for your new invoice <strong>${invoiceNumber}</strong> below. You can also see the personal message attached:</p>
              
              <div style="background: #f8fafc; padding: 15px; border-radius: 6px; font-style: italic; color: #475569; margin: 20px 0;">
                "${parsedMessage.replace(/\n/g, '<br/>')}"
              </div>

              <div class="invoice-details">
                <div class="detail-row">
                  <span class="label">Invoice Number</span>
                  <span class="value">${invoiceNumber}</span>
                </div>
                <div class="detail-row">
                  <span class="label">Due Date</span>
                  <span class="value">${dueDate || 'Upon receipt'}</span>
                </div>
                <div class="detail-row">
                  <span class="label">Total Amount</span>
                  <span class="value" style="color: #4f46e5; font-size: 18px;">${formatCurrency}</span>
                </div>
              </div>

              <p>Thank you for doing business with us!</p>
            </div>
            <div class="footer">
              <p>&copy; ${new Date().getFullYear()} Smart ERP. All rights reserved.</p>
            </div>
          </div>
        </body>
      </html>
    `;

    try {
      this.logger.log(`Sending invoice ${invoiceNumber} to ${to}`);
      const mailOptions: any = {
        to,
        subject,
        text: parsedMessage, // Fallback plain text
        html: htmlTemplate,  // Rich HTML template
      };
      
      if (pdfBuffer) {
        mailOptions.attachments = [
          {
            filename: `Invoice-${invoiceNumber || payload.invoiceId}.pdf`,
            content: pdfBuffer,
          }
        ]
      }

      await this.mailerService.sendMail(mailOptions);
      this.logger.log(`Invoice ${invoiceNumber} sent successfully to ${to}`);
    } catch (error: any) {
      this.logger.error(`Failed to send invoice ${invoiceNumber} to ${to}`, error?.stack);
      throw new InternalServerErrorException('Failed to send email. Please check SMTP configuration and try again.');
    }
  }
}

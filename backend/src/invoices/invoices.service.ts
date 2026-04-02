import * as puppeteer from 'puppeteer';
import * as nodemailer from 'nodemailer';
import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { InvoiceStatus, PaymentType } from '@prisma/client';
import { CreateInvoiceDto, ExtraChargeDto, InvoiceItemDto } from './dto/create-invoice.dto';
import { UpdateInvoiceDto } from './dto/update-invoice.dto';
import { AddPaymentDto } from './dto/add-payment.dto';

@Injectable()
export class InvoicesService {
  constructor(private prisma: PrismaService) {}

  // ─── KPI Aggregation ───────────────────────────────────────────────────────

  async getKpis() {
    const [totalInvoices, salesAgg, paidAgg, pendingAgg] = await Promise.all([
      this.prisma.invoice.count(),
      this.prisma.invoice.aggregate({ _sum: { totalAmount: true } }),
      this.prisma.invoice.aggregate({ _sum: { paidAmount: true } }),
      this.prisma.invoice.aggregate({ _sum: { balanceAmount: true } }),
    ]);

    return {
      totalInvoices,
      totalSales: salesAgg._sum.totalAmount ?? 0,
      receivedAmount: paidAgg._sum.paidAmount ?? 0,
      pendingBalance: pendingAgg._sum.balanceAmount ?? 0,
    };
  }

  // ─── Find All (paginated + filtered) ───────────────────────────────────────

  async findAll(params: {
    search?: string;
    status?: InvoiceStatus;
    paymentType?: PaymentType;
    dateFrom?: string;
    dateTo?: string;
    page?: number;
    limit?: number;
    sortBy?: string;
    sortDir?: 'asc' | 'desc';
  }) {
    const page = Math.max(1, params.page ?? 1);
    const limit = Math.min(100, Math.max(1, params.limit ?? 10));
    const skip = (page - 1) * limit;
    const search = params.search?.trim();

    const where: any = {};

    if (params.status) where.status = params.status;
    if (params.paymentType) where.paymentType = params.paymentType;
    if (params.dateFrom || params.dateTo) {
      where.invoiceDate = {};
      if (params.dateFrom) where.invoiceDate.gte = new Date(params.dateFrom);
      if (params.dateTo) where.invoiceDate.lte = new Date(params.dateTo);
    }
    if (search) {
      where.OR = [
        { invoiceNumber: { contains: search, mode: 'insensitive' } },
        { referenceNumber: { contains: search, mode: 'insensitive' } },
        { buyer: { name: { contains: search, mode: 'insensitive' } } },
      ];
    }

    const orderBy: any = {};
    const sortField = params.sortBy ?? 'createdAt';
    const sortDir = params.sortDir ?? 'desc';

    if (['invoiceDate', 'createdAt', 'totalAmount', 'status'].includes(sortField)) {
      orderBy[sortField] = sortDir;
    } else if (sortField === 'invoiceNumber') {
      orderBy.invoiceNumber = sortDir;
    } else if (sortField === 'buyerName') {
      orderBy.buyer = { name: sortDir };
    } else {
      orderBy.createdAt = 'desc';
    }

    const [data, total] = await Promise.all([
      this.prisma.invoice.findMany({
        where,
        include: {
          buyer: { select: { id: true, name: true, email: true } },
          _count: { select: { items: true } },
        },
        orderBy,
        skip,
        take: limit,
      }),
      this.prisma.invoice.count({ where }),
    ]);

    return { data, total, page, totalPages: Math.ceil(total / limit) };
  }

  // ─── Find One ──────────────────────────────────────────────────────────────

  async findOne(id: number) {
    const invoice = await this.prisma.invoice.findUnique({
      where: { id },
      include: {
        buyer: true,
        items: { include: { product: true } },
        payments: { orderBy: { paidAt: 'desc' } },
        extraCharges: true,
      },
    });
    if (!invoice) throw new NotFoundException('Invoice not found');
    return invoice;
  }

  // ─── Create ────────────────────────────────────────────────────────────────

  async create(dto: CreateInvoiceDto) {
    const { items = [], extraCharges = [], ...rest } = dto;
    const totals = this.computeTotals(items, extraCharges);

    return this.prisma.invoice.create({
      data: {
        ...rest,
        invoiceDate: rest.invoiceDate ? new Date(rest.invoiceDate) : new Date(),
        dueDate: rest.dueDate ? new Date(rest.dueDate) : undefined,
        deliveryDate: rest.deliveryDate ? new Date(rest.deliveryDate) : undefined,
        ...totals,
        balanceAmount: totals.totalAmount,
        items: {
          create: items.map((item) => ({
            productId: item.productId,
            name: item.name,
            qty: item.qty,
            unitPrice: item.unitPrice,
            discount: item.discount ?? 0,
            taxPercent: item.taxPercent ?? 0,
            total: this.computeItemTotal(item),
          })),
        },
        extraCharges: {
          create: extraCharges,
        },
      },
      include: {
        buyer: true,
        items: true,
        payments: true,
        extraCharges: true,
      },
    });
  }

  // ─── Update ────────────────────────────────────────────────────────────────

  async update(id: number, dto: UpdateInvoiceDto) {
    await this.ensureExists(id);
    const { items, extraCharges, ...rest } = dto;
    const totals = this.computeTotals(items ?? [], extraCharges ?? []);

    const current = await this.prisma.invoice.findUnique({
      where: { id },
      select: { paidAmount: true },
    });

    const paidAmount = current?.paidAmount ?? 0;
    const balanceAmount = totals.totalAmount - paidAmount;
    const status = this.deriveStatus(paidAmount, totals.totalAmount);

    return this.prisma.invoice.update({
      where: { id },
      data: {
        ...rest,
        invoiceDate: rest.invoiceDate ? new Date(rest.invoiceDate) : undefined,
        dueDate: rest.dueDate ? new Date(rest.dueDate) : undefined,
        deliveryDate: rest.deliveryDate ? new Date(rest.deliveryDate) : undefined,
        ...totals,
        paidAmount,
        balanceAmount,
        status,
        items: items
          ? {
              deleteMany: {},
              create: items.map((item) => ({
                productId: item.productId,
                name: item.name,
                qty: item.qty,
                unitPrice: item.unitPrice,
                discount: item.discount ?? 0,
                taxPercent: item.taxPercent ?? 0,
                total: this.computeItemTotal(item),
              })),
            }
          : undefined,
        extraCharges: extraCharges
          ? { deleteMany: {}, create: extraCharges }
          : undefined,
      },
      include: {
        buyer: true,
        items: true,
        payments: true,
        extraCharges: true,
      },
    });
  }

  // ─── Finalize (Draft → Unpaid) ─────────────────────────────────────────────

  async finalize(id: number) {
    const invoice = await this.ensureExists(id);
    if (invoice.status !== InvoiceStatus.DRAFT) {
      throw new BadRequestException('Only DRAFT invoices can be finalized');
    }
    const invoiceNumber = await this.generateInvoiceNumber();
    return this.prisma.invoice.update({
      where: { id },
      data: { status: InvoiceStatus.UNPAID, invoiceNumber },
      include: { buyer: true, items: true, payments: true, extraCharges: true },
    });
  }

  // ─── Mark as Fully Paid ────────────────────────────────────────────────────

  async markFullyPaid(id: number) {
    const invoice = await this.ensureExists(id);
    const remaining = invoice.balanceAmount;
    if (remaining <= 0) throw new BadRequestException('Invoice already fully paid');
    return this.addPayment(id, {
      amount: remaining,
      method: 'CASH' as any,
      reference: 'Marked as fully paid',
    });
  }

  // ─── Add Payment ───────────────────────────────────────────────────────────

  async addPayment(id: number, dto: AddPaymentDto) {
    const invoice = await this.ensureExists(id);

    if (dto.amount > invoice.balanceAmount + 0.001) {
      throw new BadRequestException('Payment exceeds outstanding balance');
    }

    const newPaid = parseFloat((invoice.paidAmount + dto.amount).toFixed(2));
    const newBalance = parseFloat((invoice.totalAmount - newPaid).toFixed(2));
    const status = this.deriveStatus(newPaid, invoice.totalAmount);

    const [payment] = await this.prisma.$transaction([
      this.prisma.payment.create({
        data: {
          invoiceId: id,
          amount: dto.amount,
          method: dto.method,
          reference: dto.reference,
        },
      }),
      this.prisma.invoice.update({
        where: { id },
        data: { paidAmount: newPaid, balanceAmount: newBalance, status },
      }),
    ]);

    return this.findOne(id);
  }

  // ─── Get Payments ─────────────────────────────────────────────────────────

  async getPayments(id: number) {
    await this.ensureExists(id);
    return this.prisma.payment.findMany({
      where: { invoiceId: id },
      orderBy: { paidAt: 'desc' },
    });
  }

  // ─── Delete ────────────────────────────────────────────────────────────────

  async remove(id: number) {
    await this.ensureExists(id);
    return this.prisma.invoice.delete({ where: { id } });
  }

  // ─── PDF ──────────────────────────────────────────────────────────────────

  async generatePdfHtml(id: number): Promise<string> {
    const inv = await this.findOne(id);
    const fmt = (n: number) =>
      n.toLocaleString('en-IN', { style: 'currency', currency: 'INR' });
    const fmtDate = (d: any) =>
      d ? new Date(d).toLocaleDateString('en-IN', { year: 'numeric', month: 'short', day: 'numeric' }) : '—';

    const itemsHtml = (inv.items as any[])
      .map(
        (it, i) => `
      <tr style="border-bottom:1px solid #e5e7eb;">
        <td style="padding:8px 12px;color:#374151;">${i + 1}</td>
        <td style="padding:8px 12px;color:#374151;">${it.name}</td>
        <td style="padding:8px 12px;text-align:right;color:#374151;">${it.qty}</td>
        <td style="padding:8px 12px;text-align:right;color:#374151;">${fmt(it.unitPrice)}</td>
        <td style="padding:8px 12px;text-align:right;color:#374151;">${it.discount}%</td>
        <td style="padding:8px 12px;text-align:right;color:#374151;">${it.taxPercent}%</td>
        <td style="padding:8px 12px;text-align:right;font-weight:600;color:#111827;">${fmt(it.total)}</td>
      </tr>`,
      )
      .join('');

    const extraHtml = (inv.extraCharges as any[])
      .map(
        (ec) => `
      <tr>
        <td style="padding:4px 8px;color:#6b7280;" colspan="6">${ec.name}</td>
        <td style="padding:4px 8px;text-align:right;color:#374151;">${fmt(ec.amount)}</td>
      </tr>`,
      )
      .join('');

    const statusColor: Record<string, string> = {
      DRAFT: '#6b7280',
      UNPAID: '#ef4444',
      PARTIAL: '#f59e0b',
      PAID: '#10b981',
    };

    return `<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8"/>
  <style>
    *{margin:0;padding:0;box-sizing:border-box;font-family:'Segoe UI',Arial,sans-serif;}
    body{background:#fff;color:#111827;font-size:13px;}
    .page{padding:40px 48px;max-width:860px;margin:auto;}
    .header{display:flex;justify-content:space-between;align-items:flex-start;margin-bottom:32px;}
    .company{font-size:22px;font-weight:700;color:#4f46e5;}
    .badge{display:inline-block;padding:4px 12px;border-radius:20px;font-size:11px;font-weight:700;color:#fff;background:${statusColor[inv.status] ?? '#6b7280'};}
    table{width:100%;border-collapse:collapse;}
    thead tr{background:#f8fafc;}
    thead th{padding:10px 12px;text-align:left;font-size:11px;font-weight:700;color:#6b7280;text-transform:uppercase;letter-spacing:.05em;}
    thead th:not(:first-child){text-align:right;}
    .total-row td{padding:8px 12px;font-weight:700;color:#111827;font-size:14px;}
    .section-title{font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:.06em;color:#9ca3af;margin-bottom:12px;}
    .info-grid{display:grid;grid-template-columns:1fr 1fr;gap:24px;margin-bottom:28px;}
    .info-block{display:flex;flex-direction:column;gap:4px;}
    .label{font-size:11px;color:#9ca3af;}
    .value{font-size:13px;color:#111827;font-weight:500;}
    .divider{border:none;border-top:1px solid #e5e7eb;margin:20px 0;}
    .sig{margin-top:48px;text-align:right;}
    img.sig-img{max-height:60px;}
  </style>
</head>
<body>
<div class="page">
  <div class="header">
    <div>
      <div class="company">Smart ERP</div>
      <div style="color:#6b7280;font-size:12px;margin-top:4px;">Invoice Management System</div>
    </div>
    <div style="text-align:right;">
      <div style="font-size:20px;font-weight:700;color:#111827;">INVOICE</div>
      <div style="color:#6b7280;font-size:12px;margin-top:2px;">${inv.invoiceNumber ?? 'DRAFT'}</div>
      <div style="margin-top:6px;"><span class="badge">${inv.status}</span></div>
    </div>
  </div>

  <div class="info-grid">
    <div class="info-block">
      <div class="section-title">Bill To</div>
      <div class="value">${(inv as any).buyer?.name ?? 'Walk-in Customer'}</div>
      <div class="label">${(inv as any).buyer?.email ?? ''}</div>
    </div>
    <div class="info-block">
      <div class="section-title">Invoice Details</div>
      <div style="display:flex;justify-content:space-between;"><span class="label">Invoice Date:</span><span class="value">${fmtDate(inv.invoiceDate)}</span></div>
      <div style="display:flex;justify-content:space-between;"><span class="label">Due Date:</span><span class="value">${fmtDate(inv.dueDate)}</span></div>
      ${inv.referenceNumber ? `<div style="display:flex;justify-content:space-between;"><span class="label">Reference:</span><span class="value">${inv.referenceNumber}</span></div>` : ''}
      <div style="display:flex;justify-content:space-between;"><span class="label">Payment Type:</span><span class="value">${inv.paymentType}</span></div>
    </div>
  </div>

  <hr class="divider"/>

  <table>
    <thead>
      <tr>
        <th style="text-align:left;">#</th>
        <th style="text-align:left;">Item</th>
        <th>Qty</th>
        <th>Unit Price</th>
        <th>Discount</th>
        <th>Tax</th>
        <th>Total</th>
      </tr>
    </thead>
    <tbody>
      ${itemsHtml}
      ${extraHtml}
    </tbody>
  </table>

  <hr class="divider"/>

  <div style="display:flex;justify-content:flex-end;">
    <table style="width:280px;">
      <tbody>
        <tr><td style="padding:4px 0;color:#6b7280;">Subtotal</td><td style="padding:4px 0;text-align:right;">${fmt(inv.subtotal)}</td></tr>
        <tr><td style="padding:4px 0;color:#6b7280;">Tax</td><td style="padding:4px 0;text-align:right;">${fmt(inv.taxAmount)}</td></tr>
        ${inv.extraChargesTotal > 0 ? `<tr><td style="padding:4px 0;color:#6b7280;">Extra Charges</td><td style="padding:4px 0;text-align:right;">${fmt(inv.extraChargesTotal)}</td></tr>` : ''}
        <tr class="total-row"><td style="padding:8px 0;border-top:2px solid #111827;">Total</td><td style="padding:8px 0;text-align:right;border-top:2px solid #111827;">${fmt(inv.totalAmount)}</td></tr>
        <tr><td style="padding:4px 0;color:#10b981;">Paid</td><td style="padding:4px 0;text-align:right;color:#10b981;">${fmt(inv.paidAmount)}</td></tr>
        <tr><td style="padding:4px 0;color:#ef4444;font-weight:600;">Balance Due</td><td style="padding:4px 0;text-align:right;color:#ef4444;font-weight:600;">${fmt(inv.balanceAmount)}</td></tr>
      </tbody>
    </table>
  </div>

  ${inv.notes ? `<div style="margin-top:24px;"><div class="section-title">Notes</div><p style="color:#6b7280;font-size:12px;margin-top:4px;">${inv.notes}</p></div>` : ''}

  ${
    inv.signatureUrl
      ? `<div class="sig"><div class="label" style="margin-bottom:8px;">Authorized Signature</div><img class="sig-img" src="${inv.signatureUrl}" alt="signature"/></div>`
      : ''
  }
</div>
</body>
</html>`;
  }

  // ─── Email Template ────────────────────────────────────────────────────────

  buildEmailBody(inv: any, bodyTemplate?: string): string {
    const template =
      bodyTemplate ??
      `Dear {{buyerName}},

Please find attached invoice {{invoiceNumber}} for ₹{{invoiceTotal}}.

Due Date: {{dueDate}}

Thank you for your business.

Regards,
Smart ERP`;

    const fmtDate = (d: any) =>
      d ? new Date(d).toLocaleDateString('en-IN') : 'N/A';

    return template
      .replace(/{{buyerName}}/g, inv.buyer?.name ?? 'Customer')
      .replace(/{{invoiceNumber}}/g, inv.invoiceNumber ?? 'DRAFT')
      .replace(/{{invoiceTotal}}/g, inv.totalAmount?.toFixed(2) ?? '0.00')
      .replace(/{{dueDate}}/g, fmtDate(inv.dueDate));
  }

  async generatePdfBuffer(id: number): Promise<Buffer> {
    const html = await this.generatePdfHtml(id);
    const browser = await puppeteer.launch({ headless: true });
    const page = await browser.newPage();
    await page.setContent(html, { waitUntil: 'networkidle0' });
    const pdf = await page.pdf({ format: 'A4', printBackground: true });
    await browser.close();
    return Buffer.from(pdf);
  }

  async sendEmail(id: number, to: string, subject: string, bodyTemplate?: string) {
    const inv = await this.findOne(id);
    const bodyText = this.buildEmailBody(inv, bodyTemplate);
    const pdfBuffer = await this.generatePdfBuffer(id);

    // Using dummy ethereal wrapper or ENV loaded credentials
    const transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST || 'smtp.ethereal.email',
      port: Number(process.env.SMTP_PORT) || 587,
      auth: {
        user: process.env.SMTP_USER || 'dummy',
        pass: process.env.SMTP_PASS || 'dummy',
      },
    });

    try {
      await transporter.sendMail({
        from: process.env.SMTP_FROM || '"Smart ERP" <noreply@smarterp.com>',
        to,
        subject,
        text: bodyText,
        attachments: [
          {
            filename: `Invoice-${inv.invoiceNumber ?? inv.id}.pdf`,
            content: pdfBuffer,
          },
        ],
      });
    } catch (error) {
      console.error('Failed to send email (check SMTP creds):', error);
      throw new BadRequestException('Failed to send email. Check SMTP configuration.');
    }
  }

  // ─── Helpers ───────────────────────────────────────────────────────────────

  private computeItemTotal(item: InvoiceItemDto): number {
    const base = item.qty * item.unitPrice;
    const afterDiscount = base - (base * (item.discount ?? 0)) / 100;
    const withTax = afterDiscount + (afterDiscount * (item.taxPercent ?? 0)) / 100;
    return parseFloat(withTax.toFixed(2));
  }

  private computeTotals(
    items: InvoiceItemDto[],
    extraCharges: ExtraChargeDto[],
  ) {
    let subtotal = 0;
    let taxAmount = 0;

    for (const item of items) {
      const base = item.qty * item.unitPrice;
      const afterDiscount = base - (base * (item.discount ?? 0)) / 100;
      const tax = (afterDiscount * (item.taxPercent ?? 0)) / 100;
      subtotal += afterDiscount;
      taxAmount += tax;
    }

    const extraChargesTotal = extraCharges.reduce((s, ec) => s + ec.amount, 0);
    const totalAmount = parseFloat(
      (subtotal + taxAmount + extraChargesTotal).toFixed(2),
    );

    return {
      subtotal: parseFloat(subtotal.toFixed(2)),
      taxAmount: parseFloat(taxAmount.toFixed(2)),
      extraChargesTotal: parseFloat(extraChargesTotal.toFixed(2)),
      totalAmount,
    };
  }

  private deriveStatus(paidAmount: number, total: number): InvoiceStatus {
    if (paidAmount <= 0) return InvoiceStatus.UNPAID;
    if (paidAmount >= total - 0.01) return InvoiceStatus.PAID;
    return InvoiceStatus.PARTIAL;
  }

  private async generateInvoiceNumber(): Promise<string> {
    const year = new Date().getFullYear();
    const prefix = `INV-${year}-`;
    
    const lastInvoice = await this.prisma.invoice.findFirst({
      where: { invoiceNumber: { startsWith: prefix } },
      orderBy: { invoiceNumber: 'desc' },
    });

    let nextSeq = 1;
    if (lastInvoice && lastInvoice.invoiceNumber) {
      const parts = lastInvoice.invoiceNumber.split('-');
      const lastSeq = parseInt(parts[2], 10);
      if (!isNaN(lastSeq)) {
        nextSeq = lastSeq + 1;
      }
    }

    const seq = String(nextSeq).padStart(5, '0');
    return `${prefix}${seq}`;
  }

  private async ensureExists(id: number) {
    const inv = await this.prisma.invoice.findUnique({ where: { id } });
    if (!inv) throw new NotFoundException('Invoice not found');
    return inv;
  }
}

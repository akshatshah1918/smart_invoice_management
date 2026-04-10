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
    const whereNotDraft = { status: { not: InvoiceStatus.DRAFT } };
    const [totalInvoices, salesAgg, paidAgg, pendingAgg] = await Promise.all([
      this.prisma.invoice.count(), // Includes Drafts
      this.prisma.invoice.aggregate({ where: whereNotDraft, _sum: { totalAmount: true } }),
      this.prisma.invoice.aggregate({ where: whereNotDraft, _sum: { paidAmount: true } }),
      this.prisma.invoice.aggregate({ where: whereNotDraft, _sum: { balanceAmount: true } }),
    ]);

    return {
      totalInvoices,
      totalSales: salesAgg._sum.totalAmount ?? 0,
      receivedAmount: paidAgg._sum.paidAmount ?? 0,
      pendingBalance: pendingAgg._sum.balanceAmount ?? 0,
    };
  }

  // ─── Orders Analytics ────────────────────────────────────────────────────────

  async getOrdersAnalytics() {
    const whereNotDraft = { status: { not: InvoiceStatus.DRAFT } };
    const [totalOrders, amountAgg, processingAgg, completedAgg] = await Promise.all([
      this.prisma.invoice.count({ where: whereNotDraft }),
      this.prisma.invoice.aggregate({ where: whereNotDraft, _sum: { totalAmount: true } }),
      this.prisma.invoice.count({ where: { status: 'UNPAID' } }), // Processing is typically Unpaid after finalizing
      this.prisma.invoice.count({ where: { status: 'PAID' } }),
    ]);

    return {
      totalOrders,
      totalAmount: amountAgg._sum.totalAmount ?? 0,
      processingCount: processingAgg,
      completedCount: completedAgg,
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

    return this.prisma.$transaction(async (tx) => {
      // 1. Process Stock for each item
      for (const item of items) {
        if (item.productId) {
          const product = await tx.product.findUnique({ where: { id: item.productId } });
          if (!product) throw new BadRequestException(`Product with ID ${item.productId} not found`);
          
          const requestedQty = Math.floor(item.qty); // Enforce integer
          if (product.stock < requestedQty) {
            throw new BadRequestException(`Insufficient stock for "${product.name}". Available: ${product.stock}, Requested: ${requestedQty}`);
          }

          // Deduct stock
          await tx.product.update({
            where: { id: item.productId },
            data: { stock: { decrement: requestedQty } }
          });
        }
      }

      // 2. Create Invoice
      return tx.invoice.create({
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
              qty: Math.floor(item.qty),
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
    });
  }

  // ─── Update ────────────────────────────────────────────────────────────────

  async update(id: number, dto: UpdateInvoiceDto) {
    const original = await this.prisma.invoice.findUnique({
      where: { id },
      include: { items: true },
    });
    if (!original) throw new NotFoundException('Invoice not found');

    const { items, extraCharges, ...rest } = dto;
    const totals = this.computeTotals(items ?? [], extraCharges ?? []);

    const paidAmount = original.paidAmount ?? 0;
    const balanceAmount = totals.totalAmount - paidAmount;
    const status = this.deriveStatus(paidAmount, totals.totalAmount);

    return this.prisma.$transaction(async (tx) => {
      // 1. Revert stock for original items
      if (items) {
        for (const it of original.items) {
          if (it.productId) {
            await tx.product.update({
              where: { id: it.productId },
              data: { stock: { increment: Math.floor(it.qty) } }
            });
          }
        }

        // 2. Deduct stock for new items
        for (const it of items) {
          if (it.productId) {
            const product = await tx.product.findUnique({ where: { id: it.productId } });
            if (!product) throw new BadRequestException(`Product ${it.productId} error`);
            
            const requestedQty = Math.floor(it.qty);
            if (product.stock < requestedQty) {
              throw new BadRequestException(`Insufficient stock for "${product.name}". Available: ${product.stock}, Requested: ${requestedQty}`);
            }

            await tx.product.update({
              where: { id: it.productId },
              data: { stock: { decrement: requestedQty } }
            });
          }
        }
      }

      // 3. Update Invoice
      return tx.invoice.update({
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
                  qty: Math.floor(item.qty),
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
    const buyer = inv.buyer as any;
    const items = inv.items as any[];
    const payments = inv.payments as any[];
    const extraCharges = inv.extraCharges as any[];

    const fmtNum = (n: number) =>
      n.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    const fmtCurrency = (n: number) => `₹${fmtNum(n)}`;
    const fmtDate = (d: any) =>
      d ? new Date(d).toLocaleDateString('en-IN', { year: 'numeric', month: 'short', day: 'numeric' }) : '—';

    // Compute CGST/SGST per item and totals
    let taxableAmount = 0;
    const taxBreakdown: Record<number, { taxableValue: number; cgst: number; sgst: number }> = {};

    for (const it of items) {
      const base = it.qty * it.unitPrice;
      const afterDiscount = base - (base * (it.discount || 0)) / 100;
      taxableAmount += afterDiscount;
      const rate = it.taxPercent || 0;
      const halfRate = rate / 2;
      const cgst = (afterDiscount * halfRate) / 100;
      const sgst = (afterDiscount * halfRate) / 100;
      if (!taxBreakdown[rate]) taxBreakdown[rate] = { taxableValue: 0, cgst: 0, sgst: 0 };
      taxBreakdown[rate].taxableValue += afterDiscount;
      taxBreakdown[rate].cgst += cgst;
      taxBreakdown[rate].sgst += sgst;
    }

    const totalCgst = Object.values(taxBreakdown).reduce((s, t) => s + t.cgst, 0);
    const totalSgst = Object.values(taxBreakdown).reduce((s, t) => s + t.sgst, 0);
    const extraChargesTotal = extraCharges.reduce((s, ec) => s + ec.amount, 0);
    const grandTotal = taxableAmount + totalCgst + totalSgst + extraChargesTotal;

    // Build product rows
    const productRows = items
      .map((it, i) => {
        const base = it.qty * it.unitPrice;
        const afterDiscount = base - (base * (it.discount || 0)) / 100;
        const hsn = it.product?.hsnSac ? `<div class="hsn">HSN: ${it.product.hsnSac}</div>` : '';
        return `<tr>
          <td class="center">${i + 1}</td>
          <td><div class="item-name">${it.name}</div>${hsn}</td>
          <td class="right">${fmtCurrency(it.unitPrice)}</td>
          <td class="center">${it.qty}</td>
          <td class="right">${fmtCurrency(afterDiscount)}</td>
        </tr>`;
      })
      .join('');

    // Build payment history rows
    const paymentRows = payments.length > 0
      ? payments
          .map(
            (p) => `<tr>
              <td>${fmtDate(p.paidAt)}</td>
              <td class="right">${fmtCurrency(p.amount)}</td>
              <td>${p.reference || '—'}</td>
            </tr>`,
          )
          .join('')
      : `<tr><td colspan="3" class="center" style="color:#9ca3af;padding:12px;">No payments recorded</td></tr>`;

    // Build tax breakdown rows
    const taxRows = Object.entries(taxBreakdown)
      .filter(([rate]) => Number(rate) > 0)
      .map(([rate, data]) => {
        const halfRate = Number(rate) / 2;
        return `
          <tr>
            <td class="tax-label">SGST @ ${halfRate}%</td>
            <td class="tax-value">${fmtCurrency(data.sgst)}</td>
          </tr>
          <tr>
            <td class="tax-label">CGST @ ${halfRate}%</td>
            <td class="tax-value">${fmtCurrency(data.cgst)}</td>
          </tr>`;
      })
      .join('');

    // Build buyer address
    const buyerAddress = buyer
      ? [
          buyer.addressLine1,
          buyer.addressLine2,
          [buyer.city, buyer.state, buyer.pincode].filter(Boolean).join(', '),
          buyer.country,
        ]
          .filter(Boolean)
          .join('<br/>')
      : '';
    const buyerLocation = buyer?.location && !buyer?.addressLine1 ? buyer.location : '';

    return `<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8"/>
  <style>
    @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&display=swap');

    * { margin: 0; padding: 0; box-sizing: border-box; }
    body {
      font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
      color: #1e293b;
      font-size: 12px;
      line-height: 1.5;
      background: #fff;
    }

    .page {
      padding: 40px 44px;
      max-width: 800px;
      margin: 0 auto;
    }

    /* ── HEADER ── */
    .header {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      padding-bottom: 24px;
      border-bottom: 3px solid #3b82f6;
      margin-bottom: 28px;
    }
    .company-name {
      font-size: 22px;
      font-weight: 800;
      color: #1e40af;
      letter-spacing: -0.5px;
      margin-bottom: 6px;
    }
    .company-details {
      font-size: 11px;
      color: #64748b;
      line-height: 1.7;
    }
    .company-details span {
      display: block;
    }
    .tax-invoice-label {
      font-size: 26px;
      font-weight: 800;
      color: #1e40af;
      text-align: right;
      letter-spacing: 1px;
    }
    .invoice-status {
      display: inline-block;
      padding: 3px 14px;
      border-radius: 20px;
      font-size: 10px;
      font-weight: 700;
      color: #fff;
      text-transform: uppercase;
      letter-spacing: 0.5px;
      margin-top: 8px;
    }

    /* ── BILL TO & INVOICE META ── */
    .meta-section {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 32px;
      margin-bottom: 28px;
    }
    .section-label {
      font-size: 10px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 1.2px;
      color: #94a3b8;
      margin-bottom: 10px;
      padding-bottom: 4px;
      border-bottom: 1px solid #e2e8f0;
    }
    .bill-to-name {
      font-size: 15px;
      font-weight: 700;
      color: #0f172a;
      margin-bottom: 4px;
    }
    .bill-to-detail {
      font-size: 11px;
      color: #64748b;
      line-height: 1.7;
    }
    .bill-to-gstin {
      font-size: 11px;
      font-weight: 600;
      color: #475569;
      margin-top: 6px;
    }
    .meta-row {
      display: flex;
      justify-content: space-between;
      padding: 5px 0;
      border-bottom: 1px dotted #e2e8f0;
    }
    .meta-label {
      font-size: 11px;
      color: #94a3b8;
      font-weight: 500;
    }
    .meta-value {
      font-size: 11px;
      color: #1e293b;
      font-weight: 600;
    }

    /* ── PRODUCT TABLE ── */
    .product-table {
      width: 100%;
      border-collapse: collapse;
      margin-bottom: 24px;
      border: 1px solid #e2e8f0;
      border-radius: 6px;
      overflow: hidden;
    }
    .product-table thead th {
      background: #1e40af;
      color: #fff;
      font-size: 10px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.8px;
      padding: 10px 14px;
      text-align: left;
    }
    .product-table thead th.right { text-align: right; }
    .product-table thead th.center { text-align: center; }
    .product-table tbody tr {
      border-bottom: 1px solid #f1f5f9;
    }
    .product-table tbody tr:nth-child(even) {
      background: #f8fafc;
    }
    .product-table tbody td {
      padding: 10px 14px;
      font-size: 12px;
      color: #334155;
    }
    .product-table tbody td.right { text-align: right; }
    .product-table tbody td.center { text-align: center; }
    .item-name { font-weight: 600; color: #0f172a; }
    .hsn { font-size: 10px; color: #94a3b8; margin-top: 2px; }

    /* ── TAX & TOTAL ── */
    .totals-section {
      display: flex;
      justify-content: flex-end;
      margin-bottom: 28px;
    }
    .totals-table {
      width: 320px;
      border-collapse: collapse;
    }
    .totals-table td {
      padding: 6px 0;
    }
    .tax-label {
      font-size: 11px;
      color: #64748b;
      font-weight: 500;
    }
    .tax-value {
      font-size: 11px;
      color: #334155;
      font-weight: 600;
      text-align: right;
    }
    .grand-total-row td {
      padding: 12px 0;
      border-top: 2px solid #1e40af;
      border-bottom: 2px solid #1e40af;
    }
    .grand-total-label {
      font-size: 14px;
      font-weight: 800;
      color: #1e40af;
    }
    .grand-total-value {
      font-size: 14px;
      font-weight: 800;
      color: #1e40af;
      text-align: right;
    }
    .paid-row .tax-label { color: #16a34a; }
    .paid-row .tax-value { color: #16a34a; }
    .balance-row .tax-label { color: #dc2626; font-weight: 700; }
    .balance-row .tax-value { color: #dc2626; font-weight: 700; }

    /* ── PAYMENT HISTORY ── */
    .payment-section {
      margin-bottom: 28px;
    }
    .payment-table {
      width: 100%;
      border-collapse: collapse;
      border: 1px solid #e2e8f0;
      border-radius: 6px;
      overflow: hidden;
    }
    .payment-table thead th {
      background: #f1f5f9;
      font-size: 10px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.8px;
      padding: 8px 14px;
      text-align: left;
      color: #475569;
    }
    .payment-table thead th.right { text-align: right; }
    .payment-table tbody td {
      padding: 8px 14px;
      font-size: 11px;
      color: #334155;
      border-bottom: 1px solid #f1f5f9;
    }
    .payment-table tbody td.right { text-align: right; font-weight: 600; }

    /* ── TERMS ── */
    .terms-section {
      margin-bottom: 28px;
      padding: 16px 20px;
      background: #f8fafc;
      border: 1px solid #e2e8f0;
      border-radius: 6px;
    }
    .terms-title {
      font-size: 10px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 1.2px;
      color: #64748b;
      margin-bottom: 8px;
    }
    .terms-list {
      list-style: none;
      padding: 0;
    }
    .terms-list li {
      font-size: 10px;
      color: #64748b;
      padding: 2px 0;
      padding-left: 12px;
      position: relative;
    }
    .terms-list li::before {
      content: '•';
      position: absolute;
      left: 0;
      color: #94a3b8;
    }

    /* ── SIGNATURE ── */
    .signature-section {
      display: flex;
      justify-content: flex-end;
      margin-top: 40px;
      padding-top: 20px;
    }
    .signature-box {
      text-align: center;
      min-width: 220px;
    }
    .sig-company {
      font-size: 12px;
      font-weight: 700;
      color: #1e40af;
      margin-bottom: 6px;
    }
    .sig-line {
      width: 100%;
      border-bottom: 1px solid #94a3b8;
      margin: 40px 0 8px;
    }
    .sig-label {
      font-size: 10px;
      color: #64748b;
      font-weight: 600;
    }
    .sig-img {
      max-height: 50px;
      margin: 10px auto;
      display: block;
    }

    /* ── FOOTER ── */
    .footer {
      text-align: center;
      margin-top: 30px;
      padding-top: 16px;
      border-top: 1px solid #e2e8f0;
      font-size: 10px;
      color: #94a3b8;
    }
  </style>
</head>
<body>
<div class="page">

  <!-- HEADER -->
  <div class="header">
    <div>
      <div class="company-name">INVOICE MANAGEMENT</div>
      <div class="company-details">
        <span>GSTIN: 24AABCU9603R1ZM</span>
        <span>24/A EXAMPLE SOCIETY, NR CRICKET GROUND</span>
        <span>AHMEDABAD - 320022</span>
        <span>Phone: 7878995544</span>
        <span>Email: akshatshah2910@gmail.com</span>
      </div>
    </div>
    <div style="text-align:right;">
      <div class="tax-invoice-label">TAX INVOICE</div>
      <div style="font-size:12px;color:#64748b;margin-top:4px;font-weight:600;">${inv.invoiceNumber ?? 'DRAFT'}</div>
      <div>
        <span class="invoice-status" style="background:${{
          DRAFT: '#6b7280',
          UNPAID: '#ef4444',
          PARTIAL: '#f59e0b',
          PAID: '#16a34a',
        }[inv.status] ?? '#6b7280'};">${inv.status}</span>
      </div>
    </div>
  </div>

  <!-- BILL TO & INVOICE META -->
  <div class="meta-section">
    <div>
      <div class="section-label">Bill To</div>
      <div class="bill-to-name">${buyer?.name ?? 'Walk-in Customer'}</div>
      <div class="bill-to-detail">
        ${buyerAddress || buyerLocation || '<span style="color:#cbd5e1;">No address on file</span>'}
      </div>
      ${buyer?.contact ? `<div class="bill-to-detail" style="margin-top:4px;">Phone: ${buyer.contact}</div>` : ''}
      ${buyer?.email ? `<div class="bill-to-detail">Email: ${buyer.email}</div>` : ''}
      ${buyer?.gstin ? `<div class="bill-to-gstin">GSTIN: ${buyer.gstin}</div>` : ''}
    </div>
    <div>
      <div class="section-label">Invoice Details</div>
      <div class="meta-row">
        <span class="meta-label">Invoice No.</span>
        <span class="meta-value">${inv.invoiceNumber ?? 'DRAFT'}</span>
      </div>
      <div class="meta-row">
        <span class="meta-label">Date</span>
        <span class="meta-value">${fmtDate(inv.invoiceDate)}</span>
      </div>
      <div class="meta-row">
        <span class="meta-label">Due Date</span>
        <span class="meta-value">${fmtDate(inv.dueDate)}</span>
      </div>
      ${inv.referenceNumber ? `<div class="meta-row"><span class="meta-label">Reference</span><span class="meta-value">${inv.referenceNumber}</span></div>` : ''}
      <div class="meta-row">
        <span class="meta-label">Place of Supply</span>
        <span class="meta-value">${buyer?.state || buyer?.city || 'Gujarat'}</span>
      </div>
      <div class="meta-row" style="border-bottom:none;">
        <span class="meta-label">Payment Type</span>
        <span class="meta-value">${inv.paymentType.replace(/_/g, ' ')}</span>
      </div>
    </div>
  </div>

  <!-- PRODUCT TABLE -->
  <table class="product-table">
    <thead>
      <tr>
        <th class="center" style="width:40px;">#</th>
        <th>Item</th>
        <th class="right">Rate / Item</th>
        <th class="center" style="width:60px;">Qty</th>
        <th class="right">Taxable Value</th>
      </tr>
    </thead>
    <tbody>
      ${productRows}
    </tbody>
  </table>

  <!-- TAX & TOTAL -->
  <div class="totals-section">
    <table class="totals-table">
      <tbody>
        <tr>
          <td class="tax-label">Taxable Amount</td>
          <td class="tax-value">${fmtCurrency(taxableAmount)}</td>
        </tr>
        ${taxRows}
        ${extraChargesTotal > 0 ? `<tr><td class="tax-label">Extra Charges</td><td class="tax-value">${fmtCurrency(extraChargesTotal)}</td></tr>` : ''}
        <tr class="grand-total-row">
          <td class="grand-total-label">Grand Total</td>
          <td class="grand-total-value">${fmtCurrency(grandTotal)}</td>
        </tr>
        <tr class="paid-row">
          <td class="tax-label">Paid Amount</td>
          <td class="tax-value">${fmtCurrency(inv.paidAmount)}</td>
        </tr>
        <tr class="balance-row">
          <td class="tax-label">Balance Due</td>
          <td class="tax-value">${fmtCurrency(inv.balanceAmount)}</td>
        </tr>
      </tbody>
    </table>
  </div>

  <!-- PAYMENT HISTORY -->
  <div class="payment-section">
    <div class="section-label">Payment History</div>
    <table class="payment-table">
      <thead>
        <tr>
          <th>Date</th>
          <th class="right">Amount</th>
          <th>Notes</th>
        </tr>
      </thead>
      <tbody>
        ${paymentRows}
      </tbody>
    </table>
  </div>

  ${inv.notes ? `<div style="margin-bottom:20px;"><div class="section-label">Notes</div><p style="font-size:11px;color:#64748b;line-height:1.7;">${inv.notes}</p></div>` : ''}

  <!-- TERMS & CONDITIONS -->
  <div class="terms-section">
    <div class="terms-title">Terms & Conditions</div>
    <ul class="terms-list">
      <li>Payment has been completed in full as per agreement.</li>
      <li>Goods once sold will not be taken back or exchanged.</li>
      <li>We are not responsible for any loss or damage after dispatch.</li>
      <li>Subject to Ahmedabad jurisdiction only.</li>
      <li>E. & O.E. (Errors and Omissions Excepted)</li>
    </ul>
  </div>

  <!-- SIGNATURE -->
  <div class="signature-section">
    <div class="signature-box">
      <div class="sig-company">For INVOICE MANAGEMENT</div>
      ${inv.signatureUrl ? `<img class="sig-img" src="${inv.signatureUrl}" alt="signature"/>` : '<div class="sig-line"></div>'}
      <div class="sig-label">Authorized Signatory</div>
    </div>
  </div>

  <!-- FOOTER -->
  <div class="footer">
    This is a computer-generated invoice. Thank you for your business.
  </div>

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
    const browser = await puppeteer.launch({
      headless: true,
      args: ['--no-sandbox', '--disable-setuid-sandbox'],
    });
    try {
      const page = await browser.newPage();
      await page.setContent(html, { waitUntil: 'networkidle0' });
      const pdf = await page.pdf({
        format: 'A4',
        printBackground: true,
        margin: { top: '10mm', right: '10mm', bottom: '10mm', left: '10mm' },
      });
      return Buffer.from(pdf);
    } finally {
      await browser.close();
    }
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

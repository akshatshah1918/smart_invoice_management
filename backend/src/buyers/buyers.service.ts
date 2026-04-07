import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Status, InvoiceStatus } from '@prisma/client';
import { CreateBuyerDto } from './dto/create-buyer.dto';
import { UpdateBuyerDto } from './dto/update-buyer.dto';

@Injectable()
export class BuyersService {
  constructor(private prisma: PrismaService) { }

  async getStats() {
    const [totalBuyers, activeBuyers, gstRegistered, locations] =
      await Promise.all([
        this.prisma.buyer.count(),
        this.prisma.buyer.count({ where: { status: Status.ACTIVE } }),
        this.prisma.buyer.count({
          where: {
            gstin: { not: null },
            NOT: { gstin: '' },
          },
        }),
        this.prisma.buyer.findMany({
          where: { location: { not: null } },
          select: { location: true },
          distinct: ['location'],
        }),
      ]);

    return {
      totalBuyers,
      activeBuyers,
      gstRegistered,
      totalLocations: locations.length,
    };
  }

  async findAll(params: {
    search?: string;
    status?: Status;
    page?: number;
    limit?: number;
  }) {
    const search = params.search?.trim();
    const status = params.status ?? Status.ACTIVE;
    const page = Math.max(1, params.page ?? 1);
    const limit = Math.max(1, Math.min(100, params.limit ?? 10));
    const skip = (page - 1) * limit;

    const where = {
      status,
      ...(search
        ? {
          OR: [
            { name: { contains: search, mode: 'insensitive' as const } },
            { email: { contains: search, mode: 'insensitive' as const } },
            { contact: { contains: search, mode: 'insensitive' as const } },
            { gstin: { contains: search, mode: 'insensitive' as const } },
            { location: { contains: search, mode: 'insensitive' as const } },
          ],
        }
        : {}),
    };

    const [data, total] = await Promise.all([
      this.prisma.buyer.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
      }),
      this.prisma.buyer.count({ where }),
    ]);

    return {
      data,
      total,
      page,
      totalPages: Math.ceil(total / limit),
    };
  }

  async findOne(id: number) {
    await this.ensureExists(id);
    return this.prisma.buyer.findUnique({ where: { id } });
  }

  async getLedger(id: number) {
    await this.ensureExists(id);

    const invoices = await this.prisma.invoice.findMany({
      where: { buyerId: id, status: { not: InvoiceStatus.DRAFT } }, // Exclude drafts from ledger typically? The requirement didn't specify, we'll fetch all.
      select: {
        id: true,
        invoiceNumber: true,
        referenceNumber: true,
        totalAmount: true,
        invoiceDate: true,
      },
    });

    const payments = await this.prisma.payment.findMany({
      where: {
        invoice: {
          buyerId: id,
        },
      },
      select: {
        id: true,
        reference: true,
        amount: true,
        paidAt: true,
      },
    });

    const transactions = [
      ...invoices.map((inv) => ({
        id: `INV-${inv.id}`,
        date: inv.invoiceDate,
        type: 'INVOICE',
        ref: inv.invoiceNumber || inv.referenceNumber || `INV-${inv.id}`,
        debit: Number(inv.totalAmount) || 0,
        credit: 0,
      })),
      ...payments.map((pay) => ({
        id: `PAY-${pay.id}`,
        date: pay.paidAt,
        type: 'PAYMENT',
        ref: pay.reference || `PAY-${pay.id}`,
        debit: 0,
        credit: Number(pay.amount) || 0,
      })),
    ];

    transactions.sort((a, b) => a.date.getTime() - b.date.getTime());

    let balance = 0;
    const ledger = transactions.map((t) => {
      balance += t.debit - t.credit;
      return { ...t, balance };
    });

    return ledger;
  }

  async getInvoices(id: number) {
    await this.ensureExists(id);
    const invoices = await this.prisma.invoice.findMany({
      where: { buyerId: id },
      orderBy: { invoiceDate: 'desc' },
    });

    return invoices.map(inv => ({
      id: inv.id,
      invoiceNumber: inv.invoiceNumber || inv.referenceNumber || `INV-${inv.id}`,
      date: inv.invoiceDate,
      total: Number(inv.totalAmount) || 0,
      paidAmount: Number(inv.paidAmount) || 0,
      balance: Number(inv.balanceAmount) || 0,
      status: inv.status,
    }));
  }

  async getPayments(id: number) {
    await this.ensureExists(id);
    const payments = await this.prisma.payment.findMany({
      where: {
        invoice: { buyerId: id },
      },
      orderBy: { paidAt: 'desc' },
      include: {
        invoice: {
           select: { invoiceNumber: true, referenceNumber: true, balanceAmount: true }
        }
      }
    });

    return payments.map(pay => ({
      id: pay.id,
      paymentDate: pay.paidAt,
      invoiceNo: pay.invoice.invoiceNumber || pay.invoice.referenceNumber || `INV-${pay.invoiceId}`,
      paidAmount: Number(pay.amount) || 0,
      remainingBalance: Number(pay.invoice.balanceAmount) || 0,
      method: pay.method,
      reference: pay.reference,
      invoiceId: pay.invoiceId,
    }));
  }

  create(dto: CreateBuyerDto) {
    return this.prisma.buyer.create({ data: dto });
  }

  async update(id: number, dto: UpdateBuyerDto) {
    await this.ensureExists(id);
    return this.prisma.buyer.update({ where: { id }, data: dto });
  }

  async archive(id: number) {
    await this.ensureExists(id);
    return this.prisma.buyer.update({ where: { id }, data: { status: Status.ARCHIVED } });
  }

  async restore(id: number) {
    await this.ensureExists(id);
    return this.prisma.buyer.update({ where: { id }, data: { status: Status.ACTIVE } });
  }

  async remove(id: number) {
    await this.ensureExists(id);
    return this.prisma.buyer.delete({ where: { id } });
  }

  private async ensureExists(id: number) {
    const existing = await this.prisma.buyer.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Buyer not found');
  }
}

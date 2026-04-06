import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { PaymentMethod } from '@prisma/client';

@Injectable()
export class PaymentsService {
  constructor(private prisma: PrismaService) {}

  // ─── Analytics / KPI ──────────────────────────────────────────────────────

  async getAnalytics() {
    const [totalAgg, countResult, pendingAgg] = await Promise.all([
      this.prisma.payment.aggregate({ _sum: { amount: true }, _avg: { amount: true } }),
      this.prisma.payment.count(),
      this.prisma.invoice.aggregate({ _sum: { balanceAmount: true } }),
    ]);

    return {
      totalCollected: totalAgg._sum.amount ?? 0,
      avgPayment: totalAgg._avg.amount ?? 0,
      totalRecords: countResult,
      pendingBalance: pendingAgg._sum.balanceAmount ?? 0,
    };
  }

  // ─── Find All (paginated + filtered) ──────────────────────────────────────

  async findAll(params: {
    search?: string;
    status?: string;
    method?: PaymentMethod;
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

    // Filter by payment method
    if (params.method) {
      where.method = params.method;
    }

    // Filter by invoice status (PAID / PARTIAL)
    if (params.status && ['PAID', 'PARTIAL'].includes(params.status)) {
      where.invoice = { ...where.invoice, status: params.status };
    }

    // Search across invoice number, reference, method
    if (search) {
      const searchOptions: any[] = [
        { reference: { contains: search, mode: 'insensitive' } },
        { invoice: { invoiceNumber: { contains: search, mode: 'insensitive' } } },
        { invoice: { buyer: { name: { contains: search, mode: 'insensitive' } } } },
      ];

      const validMethods = ['CASH', 'CARD', 'UPI', 'BANK_TRANSFER', 'CHEQUE'];
      const searchUpper = search.toUpperCase();
      if (validMethods.includes(searchUpper)) {
        searchOptions.push({ method: searchUpper as any });
      } else {
         // Some method names might have spaces, e.g. "BANK TRANSFER" instead of "BANK_TRANSFER"
         const withUnderscore = searchUpper.replace(/ /g, '_');
         if (validMethods.includes(withUnderscore)) {
             searchOptions.push({ method: withUnderscore as any });
         }
      }

      where.OR = searchOptions;
    }

    // Sort
    const orderBy: any = {};
    const sortField = params.sortBy ?? 'paidAt';
    const sortDir = params.sortDir ?? 'desc';

    if (['paidAt', 'amount'].includes(sortField)) {
      orderBy[sortField] = sortDir;
    } else {
      orderBy.paidAt = 'desc';
    }

    const [data, total] = await Promise.all([
      this.prisma.payment.findMany({
        where,
        include: {
          invoice: {
            select: {
              id: true,
              invoiceNumber: true,
              status: true,
              totalAmount: true,
              paidAmount: true,
              balanceAmount: true,
              buyer: { select: { id: true, name: true } },
            },
          },
        },
        orderBy,
        skip,
        take: limit,
      }),
      this.prisma.payment.count({ where }),
    ]);

    return { data, total, page, totalPages: Math.ceil(total / limit) };
  }
}

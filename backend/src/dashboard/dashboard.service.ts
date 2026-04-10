import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { InvoiceStatus, Status } from '@prisma/client';
import { Prisma } from '@prisma/client';

/** Parse a free-text location string like "Ahmedabad, Gujarat, India" or "City 8" */
function parseLocation(loc: string | null): { city: string | null; state: string | null; country: string | null } {
  if (!loc || !loc.trim()) return { city: null, state: null, country: null };
  const parts = loc.split(',').map((p) => p.trim()).filter(Boolean);
  if (parts.length >= 3) return { city: parts[0], state: parts[1], country: parts[2] };
  if (parts.length === 2) return { city: parts[0], state: parts[1], country: null };
  return { city: parts[0], state: null, country: null };
}

@Injectable()
export class DashboardService {
  constructor(private prisma: PrismaService) {}

  async stats() {
    const [totalUsers, totalSuppliers, totalBuyers, totalProducts, invoiceDraft, invoiceCompleted] =
      await Promise.all([
        this.prisma.user.count({ where: { status: Status.ACTIVE } }),
        this.prisma.supplier.count({ where: { status: Status.ACTIVE } }),
        this.prisma.buyer.count({ where: { status: Status.ACTIVE } }),
        this.prisma.product.count({ where: { status: Status.ACTIVE } }),
        this.prisma.invoice.count({ where: { status: InvoiceStatus.DRAFT } }),
        this.prisma.invoice.count({ where: { status: InvoiceStatus.PAID } }),
      ]);

    return {
      totalUsers,
      totalSuppliers,
      totalBuyers,
      totalProducts,
      invoiceDraft,
      invoiceCompleted,
    };
  }

  async summary(range: string = 'month') {
    const now = new Date();
    let startDate = new Date(now);
    let previousStartDate = new Date(now);
    
    // Set ranges
    if (range === 'week') {
      startDate.setDate(now.getDate() - 7);
      previousStartDate.setDate(now.getDate() - 14);
    } else if (range === 'quarter') {
      startDate.setMonth(now.getMonth() - 3);
      previousStartDate.setMonth(now.getMonth() - 6);
    } else if (range === 'year') {
      startDate.setFullYear(now.getFullYear() - 1);
      previousStartDate.setFullYear(now.getFullYear() - 2);
    } else { // month
      startDate.setMonth(now.getMonth() - 1);
      previousStartDate.setMonth(now.getMonth() - 2);
    }

    const [currentInvoices, previousInvoices, recentProducts, globalCounts] = await Promise.all([
      // Current Period Invoices (and include Buyer and Items for Top Products/Distributions)
      this.prisma.invoice.findMany({
        where: { invoiceDate: { gte: startDate }, status: { not: InvoiceStatus.DRAFT } },
        include: { buyer: true, items: { include: { product: true } } }
      }),
      // Previous Period Invoices (for trends)
      this.prisma.invoice.findMany({
        where: { invoiceDate: { gte: previousStartDate, lt: startDate }, status: { not: InvoiceStatus.DRAFT } },
      }),
      // Recent Products
      this.prisma.product.findMany({
        where: { status: Status.ACTIVE },
        orderBy: { createdAt: 'desc' },
        take: 5,
        include: { supplier: true }
      }),
      // Global Entity Counts
      Promise.all([
        this.prisma.user.count({ where: { status: Status.ACTIVE } }),
        this.prisma.supplier.count({ where: { status: Status.ACTIVE } }),
        this.prisma.buyer.count({ where: { status: Status.ACTIVE } }),
        this.prisma.product.count({ where: { status: Status.ACTIVE } }),
      ])
    ]);

    const [totalUsers, totalSuppliers, totalBuyers, totalProducts] = globalCounts;

    // --- Aggregations ---
    const kpis = {
      totalInvoices: currentInvoices.length,
      totalSales: currentInvoices.reduce((acc, inv) => acc + inv.totalAmount, 0),
      received: currentInvoices.reduce((acc, inv) => acc + inv.paidAmount, 0),
      pending: currentInvoices.reduce((acc, inv) => acc + inv.balanceAmount, 0),
    };

    const prevKpis = {
      totalInvoices: previousInvoices.length,
      totalSales: previousInvoices.reduce((acc, inv) => acc + inv.totalAmount, 0),
      received: previousInvoices.reduce((acc, inv) => acc + inv.paidAmount, 0),
      pending: previousInvoices.reduce((acc, inv) => acc + inv.balanceAmount, 0),
    };

    const calculateTrend = (curr: number, prev: number) => {
      if (prev === 0) return curr > 0 ? 100 : 0;
      const t = ((curr - prev) / prev) * 100;
      // Cap at 99.9 to keep percentages realistic (per user request)
      return Number(Math.min(99.9, t).toFixed(1));
    };

    const kpiTrends = {
      totalInvoices: calculateTrend(kpis.totalInvoices, prevKpis.totalInvoices),
      totalSales: calculateTrend(kpis.totalSales, prevKpis.totalSales),
      received: calculateTrend(kpis.received, prevKpis.received),
      pending: calculateTrend(kpis.pending, prevKpis.pending),
    };

    // --- Invoice Status ---
    const invoiceStatus = {
      paid: currentInvoices.filter(i => i.status === 'PAID').length,
      partial: currentInvoices.filter(i => i.status === 'PARTIAL').length,
      unpaid: currentInvoices.filter(i => i.status === 'UNPAID').length,
    };

    // --- Revenue Trend ---
    const dateMap: Record<string, number> = {};
    currentInvoices.forEach(inv => {
      const dateKey = inv.invoiceDate.toISOString().split('T')[0];
      dateMap[dateKey] = (dateMap[dateKey] || 0) + inv.totalAmount;
    });
    const revenueTrend = Object.entries(dateMap)
      .map(([date, value]) => ({ date, value }))
      .sort((a, b) => a.date.localeCompare(b.date));

    // --- Top Buyers ---
    const buyerMap: Record<string, any> = {};
    currentInvoices.forEach(inv => {
      if (!inv.buyerId) return;
      if (!buyerMap[inv.buyerId]) {
        buyerMap[inv.buyerId] = { 
          id: inv.buyerId, 
          name: inv.buyer?.name || 'Walk-in', 
          totalInvoices: 0, 
          totalSales: 0, 
          pending: 0 
        };
      }
      buyerMap[inv.buyerId].totalInvoices++;
      buyerMap[inv.buyerId].totalSales += inv.totalAmount;
      buyerMap[inv.buyerId].pending += inv.balanceAmount;
    });
    const topBuyers = Object.values(buyerMap)
      .sort((a, b) => b.totalSales - a.totalSales)
      .slice(0, 5);

    // --- Top Products ---
    const prodMap: Record<string, any> = {};
    currentInvoices.forEach(inv => {
      inv.items.forEach(it => {
        if (!it.productId) return;
        if (!prodMap[it.productId]) {
          prodMap[it.productId] = { name: it.product?.name || 'Unknown', value: 0 };
        }
        prodMap[it.productId].value += it.total;
      });
    });
    const topProducts = Object.values(prodMap)
      .sort((a, b) => b.value - a.value)
      .slice(0, 5);

    // --- Today Snapshot ---
    const todayLocal = new Date();
    todayLocal.setHours(0, 0, 0, 0);
    const todayInvoices = currentInvoices.filter(i => {
      const d = new Date(i.invoiceDate);
      d.setHours(0, 0, 0, 0);
      return d.getTime() === todayLocal.getTime();
    });
    const todaySnapshot = {
      count: todayInvoices.length,
      revenue: todayInvoices.reduce((acc, i) => acc + i.totalAmount, 0),
    };

    // --- Distributions ---
    const distributions = {
      country: {} as Record<string, number>,
      state: {} as Record<string, number>,
      city: {} as Record<string, number>,
      area: {} as Record<string, number>,
    };

    currentInvoices.forEach(inv => {
      const b = inv.buyer;
      if (!b) return;
      const parsed = parseLocation(b.location);
      const country = b.country || parsed.country || 'Unknown';
      const state = b.state || parsed.state || 'Unknown';
      const city = b.city || parsed.city || 'Unknown';
      const area = b.addressLine1 || (b.location && b.location.trim() ? b.location.trim() : 'Unknown');

      distributions.country[country] = (distributions.country[country] || 0) + inv.totalAmount;
      distributions.state[state] = (distributions.state[state] || 0) + inv.totalAmount;
      distributions.city[city] = (distributions.city[city] || 0) + inv.totalAmount;
      distributions.area[area] = (distributions.area[area] || 0) + inv.totalAmount;
    });

    const formatDist = (obj: Record<string, number>) => 
      Object.entries(obj).map(([name, value]) => ({ name, value }))
        .sort((a, b) => b.value - a.value).slice(0, 5);

    return {
      kpis,
      kpiTrends,
      invoiceStatus,
      revenueTrend,
      topBuyers,
      topProducts,
      todaySnapshot,
      entities: {
        users: totalUsers,
        suppliers: totalSuppliers,
        buyers: totalBuyers,
        products: totalProducts,
      },
      recentProducts: recentProducts.map(p => ({
        id: p.id,
        name: p.name,
        sku: p.sku,
        price: p.price,
        stock: p.stock,
        supplier: p.supplier?.name || '—'
      })),
      distributions: {
        country: formatDist(distributions.country),
        state: formatDist(distributions.state),
        city: formatDist(distributions.city),
        area: formatDist(distributions.area),
      },
      lastUpdated: new Date().toISOString(),
    };
  }

  /**
   * Daybook – daily activity tracker
   * Returns summary KPIs and a unified timeline of invoices + payments for a given date.
   */
  async daybook(dateString?: string) {
    // Determine day boundaries
    const target = dateString ? new Date(dateString) : new Date();
    const startOfDay = new Date(target);
    startOfDay.setHours(0, 0, 0, 0);
    const endOfDay = new Date(target);
    endOfDay.setHours(23, 59, 59, 999);

    // Fetch invoices and payments created on the given day
    const [invoices, payments] = await Promise.all([
      this.prisma.invoice.findMany({
        where: {
          createdAt: { gte: startOfDay, lte: endOfDay },
          status: { not: InvoiceStatus.DRAFT },
        },
        include: { buyer: true },
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.payment.findMany({
        where: {
          paidAt: { gte: startOfDay, lte: endOfDay },
        },
        include: { invoice: { include: { buyer: true } } },
        orderBy: { paidAt: 'desc' },
      }),
    ]);

    // ── Summary KPIs ──
    const totalSales = invoices.reduce((sum, inv) => sum + inv.totalAmount, 0);
    const totalInvoices = invoices.length;
    const totalPayments = payments.reduce((sum, p) => sum + p.amount, 0);
    const outstandingAmount = invoices.reduce((sum, inv) => sum + inv.balanceAmount, 0);

    // ── Unified Timeline ──
    type TimelineEvent = {
      type: 'INVOICE' | 'PAYMENT';
      amount: number;
      time: Date;
      reference: string;
      status: string;
      buyerName: string;
      invoiceId?: number;
    };

    const timeline: TimelineEvent[] = [];

    for (const inv of invoices) {
      timeline.push({
        type: 'INVOICE',
        amount: inv.totalAmount,
        time: inv.createdAt,
        reference: inv.invoiceNumber || `INV-${inv.id}`,
        status: inv.status,
        buyerName: inv.buyer?.name || 'Walk-in',
        invoiceId: inv.id,
      });
    }

    for (const pay of payments) {
      timeline.push({
        type: 'PAYMENT',
        amount: pay.amount,
        time: pay.paidAt,
        reference: pay.reference || `PAY-${pay.id}`,
        status: pay.invoice?.status || 'PAID',
        buyerName: pay.invoice?.buyer?.name || 'Walk-in',
        invoiceId: pay.invoiceId,
      });
    }

    // Sort latest first
    timeline.sort((a, b) => new Date(b.time).getTime() - new Date(a.time).getTime());

    // ── Invoices table data ──
    const invoicesList = invoices.map((inv) => ({
      id: inv.id,
      invoiceNumber: inv.invoiceNumber || `INV-${inv.id}`,
      buyerName: inv.buyer?.name || 'Walk-in',
      totalAmount: inv.totalAmount,
      paidAmount: inv.paidAmount,
      balanceAmount: inv.balanceAmount,
      status: inv.status,
      createdAt: inv.createdAt,
    }));

    // ── Payments table data ──
    const paymentsList = payments.map((p) => ({
      id: p.id,
      invoiceNumber: p.invoice?.invoiceNumber || `INV-${p.invoiceId}`,
      buyerName: p.invoice?.buyer?.name || 'Walk-in',
      amount: p.amount,
      method: p.method,
      reference: p.reference || `PAY-${p.id}`,
      paidAt: p.paidAt,
    }));

    return {
      date: startOfDay.toISOString().split('T')[0],
      summary: {
        totalSales,
        totalInvoices,
        totalPayments,
        outstandingAmount,
      },
      timeline,
      invoices: invoicesList,
      payments: paymentsList,
    };
  }
}

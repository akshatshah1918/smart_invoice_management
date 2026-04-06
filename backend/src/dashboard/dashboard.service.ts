import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { InvoiceStatus, Status } from '@prisma/client';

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

  async analytics(range: string) {
    const now = new Date();
    let startDate = new Date();
    startDate.setHours(0, 0, 0, 0);

    // Filter rules
    if (range === 'week') startDate.setDate(now.getDate() - 7);
    else if (range === 'month') startDate.setMonth(now.getMonth() - 1);
    else if (range === 'quarter') startDate.setMonth(now.getMonth() - 3);
    else if (range === 'year') startDate.setFullYear(now.getFullYear() - 1);
    else startDate.setDate(now.getDate() - 30); // fallback month

    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);

    // 1. Entities Global
    const [users, suppliers, buyers, products, recentProducts] = await Promise.all([
      this.prisma.user.count({ where: { status: Status.ACTIVE } }),
      this.prisma.supplier.count({ where: { status: Status.ACTIVE } }),
      this.prisma.buyer.count({ where: { status: Status.ACTIVE } }),
      this.prisma.product.count({ where: { status: Status.ACTIVE } }),
      this.prisma.product.findMany({
        where: { status: Status.ACTIVE },
        orderBy: { createdAt: 'desc' },
        take: 5,
        select: { id: true, name: true, sku: true, price: true, stock: true, createdAt: true },
      }),
    ]);

    // 2. Fetch invoices for the period
    const invoices = await this.prisma.invoice.findMany({
      where: { invoiceDate: { gte: startDate } },
      include: {
        buyer: true,
        items: { include: { product: true } }
      },
      orderBy: { invoiceDate: 'asc' }
    });

    // We will aggregate strictly in-memory for simpler cross-referencing
    let totalSales = 0;
    let received = 0;
    let pending = 0;
    
    let todaySales = 0;
    let todayCount = 0;

    const statusCount: Record<string, number> = { PAID: 0, UNPAID: 0, PARTIAL: 0, DRAFT: 0 };
    const dateRevenue: Record<string, number> = {};
    const buyerRevenue: Record<string, { id: number, name: string, amount: number, pending: number, invoices: number }> = {};
    const locMap: Record<string, Record<string, number>> = { country: {}, state: {}, city: {}, area: {} };

    invoices.forEach((inv) => {
      // Base stats
      totalSales += inv.totalAmount;
      received += inv.paidAmount;
      pending += inv.balanceAmount;
      statusCount[inv.status] = (statusCount[inv.status] || 0) + 1;

      // Today stats
      if (inv.invoiceDate >= todayStart) {
        todayCount++;
        todaySales += inv.totalAmount;
      }

      // Revenue Trend
      if (inv.status !== 'DRAFT') {
         let dateKey = '';
         if (range === 'year' || range === 'quarter') {
            const m = inv.invoiceDate.toLocaleString('default', { month: 'short' });
            const y = inv.invoiceDate.getFullYear();
            dateKey = `${m} ${y}`;
         } else { // week or month
            dateKey = inv.invoiceDate.toISOString().split('T')[0];
         }
         dateRevenue[dateKey] = (dateRevenue[dateKey] || 0) + inv.totalAmount;
      }

      // Top Buyers + Location
      if (inv.buyer && inv.status !== 'DRAFT') {
         const bId = inv.buyerId!.toString();
         if (!buyerRevenue[bId]) {
           buyerRevenue[bId] = { id: inv.buyerId!, name: inv.buyer.name, amount: 0, pending: 0, invoices: 0 };
         }
         buyerRevenue[bId].amount += inv.totalAmount;
         buyerRevenue[bId].pending += inv.balanceAmount;
         buyerRevenue[bId].invoices += 1;

         const b = inv.buyer;
         // Parse free-text location field as primary source; fall back to explicit columns
         const parsed = parseLocation(b.location);
         const resolvedCity    = b.city    || parsed.city;
         const resolvedState   = b.state   || parsed.state;
         const resolvedCountry = b.country || parsed.country;
         // Use full location string as area when addressLine1 is empty
         const resolvedArea    = b.addressLine1 || (b.location && b.location.trim() ? b.location.trim() : null);

         if (resolvedCountry) locMap.country[resolvedCountry] = (locMap.country[resolvedCountry] || 0) + inv.totalAmount;
         if (resolvedState)   locMap.state[resolvedState]     = (locMap.state[resolvedState]     || 0) + inv.totalAmount;
         if (resolvedCity)    locMap.city[resolvedCity]       = (locMap.city[resolvedCity]       || 0) + inv.totalAmount;
         if (resolvedArea)    locMap.area[resolvedArea]       = (locMap.area[resolvedArea]       || 0) + inv.totalAmount;
      }
    });

    // Top Products
    const prodRevenue: Record<string, { name: string, amount: number, qty: number }> = {};
    invoices.forEach(inv => {
      if (inv.status !== 'DRAFT') {
        inv.items.forEach(it => {
          if (it.productId && it.product) {
            const pId = it.productId.toString();
            if (!prodRevenue[pId]) prodRevenue[pId] = { name: it.product.name, amount: 0, qty: 0 };
            prodRevenue[pId].amount += it.total;
            prodRevenue[pId].qty += it.qty;
          }
        });
      }
    });

    // Formatting 
    const trend = Object.entries(dateRevenue).map(([label, revenue]) => ({ label, revenue }));
    
    if (range === 'week' || range === 'month') trend.sort((a, b) => new Date(a.label).getTime() - new Date(b.label).getTime());

    const statusChart = Object.entries(statusCount).filter(([k]) => k !== 'DRAFT').map(([name, value]) => ({ name, value }));

    const topBuyers = Object.values(buyerRevenue).sort((a,b) => b.amount - a.amount).slice(0, 5);
    const topProducts = Object.values(prodRevenue).sort((a,b) => b.qty - a.qty).slice(0, 5);
    const entitiesChart = [
      { name: 'Products', value: products },
      { name: 'Buyers', value: buyers },
      { name: 'Suppliers', value: suppliers },
      { name: 'Users', value: users },
    ];

    const serializeLoc = (obj: any) => Object.entries(obj).map(([name, value]) => ({ name, value })).sort((a:any, b:any) => b.value - a.value).slice(0, 5);

    return {
      range,
      totalRevenue: totalSales,
      overview: {
        totalSales,
        received,
        pending,
        progress: totalSales > 0 ? Math.round((received / totalSales) * 100) : 0,
        todayCount,
        todaySales
      },
      entities: { products, buyers, suppliers, users },
      trend,
      statusChart,
      topBuyers,
      topProducts,
      entitiesChart,
      location: {
        country: serializeLoc(locMap.country),
        state: serializeLoc(locMap.state),
        city: serializeLoc(locMap.city),
        area: serializeLoc(locMap.area),
      },
      recentProducts
    };
  }
}


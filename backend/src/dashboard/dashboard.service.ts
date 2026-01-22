import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { InvoiceStatus, Status } from '@prisma/client';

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
        this.prisma.invoice.count({ where: { status: InvoiceStatus.COMPLETED } }),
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
}


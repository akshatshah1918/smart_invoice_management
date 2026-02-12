import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { InvoiceStatus } from '@prisma/client';

@Injectable()
export class AnalyticsService {
    constructor(private prisma: PrismaService) { }

    async totalRevenue(): Promise<{ totalRevenue: number }> {
        const count = await this.prisma.invoice.count({
            where: { status: InvoiceStatus.COMPLETED },
        });

        return { totalRevenue: count };
    }
}

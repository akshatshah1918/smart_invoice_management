import { PrismaClient, Status, InvoiceStatus, PaymentType } from '@prisma/client';
import * as bcrypt from 'bcrypt';

const prisma = new PrismaClient();

async function main() {
  // Permissions
  const permissionKeys = [
    'dashboard.read',
    'user.create',
    'user.read',
    'user.update',
    'user.delete',
    'user.archive',
    'user.restore',
    'buyer.create',
    'buyer.read',
    'buyer.update',
    'buyer.delete',
    'buyer.archive',
    'buyer.restore',
    'supplier.create',
    'supplier.read',
    'supplier.update',
    'supplier.delete',
    'supplier.archive',
    'supplier.restore',
    'product.create',
    'product.read',
    'product.update',
    'product.delete',
    'product.archive',
    'product.restore',
    'role.create',
    'role.read',
    'role.update',
    'role.delete',
    'permission.create',
    'permission.read',
    'permission.update',
    'permission.delete',
    // Invoice permissions
    'invoice.create',
    'invoice.read',
    'invoice.update',
    'invoice.delete',
  ];

  const permissions = await Promise.all(
    permissionKeys.map((key) =>
      prisma.permission.upsert({
        where: { key },
        update: {},
        create: { key, name: key },
      }),
    ),
  );

  // Roles
  const superAdminRole = await prisma.role.upsert({
    where: { key: 'SUPER_ADMIN' },
    update: {},
    create: { key: 'SUPER_ADMIN', name: 'Super Admin' },
  });

  const adminRole = await prisma.role.upsert({
    where: { key: 'ADMIN' },
    update: {},
    create: { key: 'ADMIN', name: 'Admin' },
  });

  const employeeRole = await prisma.role.upsert({
    where: { key: 'EMPLOYEE' },
    update: {},
    create: { key: 'EMPLOYEE', name: 'Employee' },
  });

  // Assign permissions
  const allPermissionIds = permissions.map((p) => p.id);
  // SUPER_ADMIN: all
  await prisma.rolePermission.deleteMany({ where: { roleId: superAdminRole.id } });
  await prisma.rolePermission.createMany({
    data: allPermissionIds.map((pid) => ({ roleId: superAdminRole.id, permissionId: pid })),
    skipDuplicates: true,
  });

  // ADMIN: no delete
  const adminPermIds = permissions
    .filter((p) => !p.key.endsWith('.delete'))
    .map((p) => p.id);
  await prisma.rolePermission.deleteMany({ where: { roleId: adminRole.id } });
  await prisma.rolePermission.createMany({
    data: adminPermIds.map((pid) => ({ roleId: adminRole.id, permissionId: pid })),
    skipDuplicates: true,
  });

  // EMPLOYEE: only create/read
  const employeePermIds = permissions
    .filter((p) => p.key.endsWith('.create') || p.key.endsWith('.read'))
    .map((p) => p.id);
  await prisma.rolePermission.deleteMany({ where: { roleId: employeeRole.id } });
  await prisma.rolePermission.createMany({
    data: employeePermIds.map((pid) => ({ roleId: employeeRole.id, permissionId: pid })),
    skipDuplicates: true,
  });

  // Users
  const superAdminPasswordHash = await bcrypt.hash('Admin@123', 10);
  await prisma.user.upsert({
    where: { email: 'superadmin@gmail.com' },
    update: {},
    create: { name: 'Super Admin', email: 'superadmin@gmail.com', password: superAdminPasswordHash, roleId: superAdminRole.id, status: Status.ACTIVE },
  });

  const adminPasswordHash = await bcrypt.hash('Admin@123', 10);
  await prisma.user.upsert({
    where: { email: 'admin@gmail.com' },
    update: {},
    create: { name: 'Admin', email: 'admin@gmail.com', password: adminPasswordHash, roleId: adminRole.id, status: Status.ACTIVE },
  });

  const employeePasswordHash = await bcrypt.hash('Admin@123', 10);
  await prisma.user.upsert({
    where: { email: 'user@gmail.com' },
    update: {},
    create: { name: 'User', email: 'user@gmail.com', password: employeePasswordHash, roleId: employeeRole.id, status: Status.ACTIVE },
  });

  // Suppliers
  const suppliers = await Promise.all(
    Array.from({ length: 5 }).map(async (_, i) => {
      const existing = await prisma.supplier.findFirst({ where: { email: `supplier${i + 1}@company.com` } });
      if (existing) return existing;
      return prisma.supplier.create({
        data: { name: `Supplier ${i + 1}`, email: `supplier${i + 1}@company.com`, contact: `+1-555-000${i + 1}`, location: 'City ' + (i + 1), status: Status.ACTIVE },
      });
    }),
  );

  // Buyers
  const buyers = await Promise.all(
    Array.from({ length: 10 }).map(async (_, i) => {
      const existing = await prisma.buyer.findFirst({ where: { email: `buyer${i + 1}@client.com` } });
      if (existing) return existing;
      return prisma.buyer.create({
        data: { name: `Buyer ${i + 1}`, email: `buyer${i + 1}@client.com`, contact: `+1-555-100${i + 1}`, gstin: `GSTIN${1000 + i}`, location: 'City ' + (i + 1), status: Status.ACTIVE },
      });
    }),
  );

  // Products
  const products = await Promise.all(
    Array.from({ length: 12 }).map((_, i) =>
      prisma.product.upsert({
        where: { sku: `SKU-${1000 + i}` },
        update: {},
        create: { sku: `SKU-${1000 + i}`, name: `Product ${i + 1}`, category: i % 2 === 0 ? 'Category A' : 'Category B', supplierId: suppliers[i % suppliers.length]?.id, price: 100 + i * 50, stock: 50 + i * 5, hsnSac: `HSN${2000 + i}`, status: Status.ACTIVE },
      }),
    ),
  );

  // Sample Invoices
  const invoiceStatuses: InvoiceStatus[] = ['DRAFT', 'UNPAID', 'PARTIAL', 'PAID'];
  const paymentTypes: PaymentType[] = ['CASH', 'UPI', 'CARD', 'BANK_TRANSFER'];

  for (let i = 0; i < 15; i++) {
    const status = invoiceStatuses[i % invoiceStatuses.length];
    const buyerIdx = i % buyers.length;
    const buyer = buyers[buyerIdx];
    if (!buyer) continue;

    const qty1 = 2 + (i % 3);
    const price1 = products[i % products.length]?.price ?? 100;
    const tax = 18;
    const afterDiscountBase = qty1 * price1;
    const taxAmt = (afterDiscountBase * tax) / 100;
    const itemTotal = parseFloat((afterDiscountBase + taxAmt).toFixed(2));
    const subtotal = afterDiscountBase;
    const totalAmount = itemTotal;
    const paidAmount =
      status === 'PAID' ? totalAmount :
      status === 'PARTIAL' ? parseFloat((totalAmount * 0.5).toFixed(2)) :
      status === 'UNPAID' ? 0 : 0;
    const balance = parseFloat((totalAmount - paidAmount).toFixed(2));

    const invoiceNumber = status !== 'DRAFT' ? `INV-${new Date().getFullYear()}-${String(i + 1).padStart(5, '0')}` : null;

    const existing = status !== 'DRAFT'
      ? await prisma.invoice.findUnique({ where: { invoiceNumber: invoiceNumber! } })
      : null;
    if (existing) continue;

    await prisma.invoice.create({
      data: {
        invoiceNumber,
        buyerId: buyer.id,
        status,
        paymentType: paymentTypes[i % paymentTypes.length],
        invoiceDate: new Date(Date.now() - i * 86400000 * 3),
        dueDate: new Date(Date.now() + (30 - i * 2) * 86400000),
        subtotal: parseFloat(subtotal.toFixed(2)),
        taxAmount: parseFloat(taxAmt.toFixed(2)),
        extraChargesTotal: 0,
        totalAmount,
        paidAmount,
        balanceAmount: balance,
        notes: i % 3 === 0 ? 'Thank you for your business!' : null,
        items: {
          create: [{
            productId: products[i % products.length]?.id,
            name: products[i % products.length]?.name ?? `Product ${i + 1}`,
            qty: qty1,
            unitPrice: price1,
            discount: 0,
            taxPercent: tax,
            total: itemTotal,
          }],
        },
        payments: paidAmount > 0 ? {
          create: [{
            amount: paidAmount,
            method: 'CASH',
            reference: `PAY-${i + 1}`,
          }],
        } : undefined,
      },
    });
  }

  console.log('✅ Seed completed successfully');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

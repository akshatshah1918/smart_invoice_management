import { PrismaClient, Status, InvoiceStatus } from '@prisma/client';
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
  await prisma.rolePermission.deleteMany({
    where: { roleId: superAdminRole.id },
  });
  await prisma.rolePermission.createMany({
    data: allPermissionIds.map((pid) => ({
      roleId: superAdminRole.id,
      permissionId: pid,
    })),
    skipDuplicates: true,
  });

  // ADMIN: no delete
  const adminPermIds = permissions
    .filter((p) => !p.key.endsWith('.delete'))
    .map((p) => p.id);
  await prisma.rolePermission.deleteMany({
    where: { roleId: adminRole.id },
  });
  await prisma.rolePermission.createMany({
    data: adminPermIds.map((pid) => ({
      roleId: adminRole.id,
      permissionId: pid,
    })),
    skipDuplicates: true,
  });

  // EMPLOYEE: only create/read
  const employeePermIds = permissions
    .filter((p) => p.key.endsWith('.create') || p.key.endsWith('.read'))
    .map((p) => p.id);
  await prisma.rolePermission.deleteMany({
    where: { roleId: employeeRole.id },
  });
  await prisma.rolePermission.createMany({
    data: employeePermIds.map((pid) => ({
      roleId: employeeRole.id,
      permissionId: pid,
    })),
    skipDuplicates: true,
  });

  // Super admin user
  const superAdminPasswordHash = await bcrypt.hash('Admin@123', 10);
  await prisma.user.upsert({
    where: { email: 'superadmin@gmail.com' },
    update: {},
    create: {
      name: 'Super Admin',
      email: 'superadmin@gmail.com',
      password: superAdminPasswordHash,
      roleId: superAdminRole.id,
      status: Status.ACTIVE,
    },
  });

  // Admin user
  const adminPasswordHash = await bcrypt.hash('Admin@123', 10);
  await prisma.user.upsert({
    where: { email: 'admin@gmail.com' },
    update: {},
    create: {
      name: 'Admin',
      email: 'admin@gmail.com',
      password: adminPasswordHash,
      roleId: adminRole.id,
      status: Status.ACTIVE,
    },
  });

  // Employee user
  const employeePasswordHash = await bcrypt.hash('Admin@123', 10);
  await prisma.user.upsert({
    where: { email: 'user@gmail.com' },
    update: {},
    create: {
      name: 'User',
      email: 'user@gmail.com',
      password: employeePasswordHash,
      roleId: employeeRole.id,
      status: Status.ACTIVE,
    },
  });

  // Seed Suppliers
  const suppliers = await Promise.all(
    Array.from({ length: 5 }).map(async (_, i) => {
      const existing = await prisma.supplier.findFirst({
        where: { email: `supplier${i + 1}@company.com` },
      });
      if (existing) return existing;
      return prisma.supplier.create({
        data: {
          name: `Supplier ${i + 1}`,
          email: `supplier${i + 1}@company.com`,
          contact: `+1-555-000${i + 1}`,
          location: 'City ' + (i + 1),
          status: Status.ACTIVE,
        },
      });
    }),
  );

  // Seed Buyers
  await Promise.all(
    Array.from({ length: 10 }).map(async (_, i) => {
      const existing = await prisma.buyer.findFirst({
        where: { email: `buyer${i + 1}@client.com` },
      });
      if (existing) return existing;
      return prisma.buyer.create({
        data: {
          name: `Buyer ${i + 1}`,
          email: `buyer${i + 1}@client.com`,
          contact: `+1-555-100${i + 1}`,
          gstin: `GSTIN${1000 + i}`,
          location: 'City ' + (i + 1),
          status: Status.ACTIVE,
        },
      });
    }),
  );

  // Seed Products
  await Promise.all(
    Array.from({ length: 12 }).map((_, i) =>
      prisma.product.upsert({
        where: { sku: `SKU-${1000 + i}` },
        update: {},
        create: {
          sku: `SKU-${1000 + i}`,
          name: `Product ${i + 1}`,
          category: i % 2 === 0 ? 'Category A' : 'Category B',
          supplierId: suppliers[i % suppliers.length]?.id,
          price: 10 + i * 2,
          stock: 50 + i * 5,
          hsnSac: `HSN${2000 + i}`,
          status: Status.ACTIVE,
        },
      }),
    ),
  );

  // Seed Invoices
  await Promise.all(
    Array.from({ length: 20 }).map((_, i) =>
      prisma.invoice.upsert({
        where: { number: `INV-${1000 + i}` },
        update: {},
        create: {
          number: `INV-${1000 + i}`,
          status: i % 3 === 0 ? InvoiceStatus.DRAFT : InvoiceStatus.COMPLETED,
        },
      }),
    ),
  );
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });


import { PrismaClient, Status, InvoiceStatus, PaymentType } from '@prisma/client';
import * as bcrypt from 'bcrypt';

const prisma = new PrismaClient();

async function main() {
  console.log('--- Cleaning Data ---');
  await prisma.payment.deleteMany({});
  await prisma.extraCharge.deleteMany({});
  await prisma.invoiceItem.deleteMany({});
  await prisma.invoice.deleteMany({});
  await prisma.product.deleteMany({});
  await prisma.buyer.deleteMany({});
  await prisma.supplier.deleteMany({});

  console.log('--- Seeding Structural Data ---');
  const permissionKeys = [
    'dashboard.read', 'user.create', 'user.read', 'user.update', 'user.delete',
    'buyer.create', 'buyer.read', 'buyer.update', 'buyer.delete',
    'supplier.create', 'supplier.read', 'supplier.update', 'supplier.delete',
    'product.create', 'product.read', 'product.update', 'product.delete',
    'role.create', 'role.read', 'role.update', 'role.delete',
    'invoice.create', 'invoice.read', 'invoice.update', 'invoice.delete',
  ];
  const permissions = await Promise.all(permissionKeys.map(key => prisma.permission.upsert({ where: { key }, update: {}, create: { key, name: key } })));
  const superAdminRole = await prisma.role.upsert({ where: { key: 'SUPER_ADMIN' }, update: {}, create: { key: 'SUPER_ADMIN', name: 'Super Admin' } });
  await prisma.rolePermission.createMany({ data: permissions.map(p => ({ roleId: superAdminRole.id, permissionId: p.id })), skipDuplicates: true });
  const passwordHash = await bcrypt.hash('Admin@123', 10);
  await prisma.user.upsert({ where: { email: 'admin@gmail.com' }, update: { password: passwordHash }, create: { name: 'Admin User', email: 'admin@gmail.com', password: passwordHash, roleId: superAdminRole.id, status: Status.ACTIVE } });

  console.log('--- Seeding 15 Suppliers ---');
  const supplierSources = [
    { name: 'RK Industrial Tools', email: 'sales@rkindustrial.in', contact: '9876543210', location: 'New Delhi, Delhi' },
    { name: 'Patel Chemicals', email: 'info@patelchems.com', contact: '9123456789', location: 'Ahmedabad, Gujarat' },
    { name: 'Reddy Med Supplies', email: 'order@reddymed.in', contact: '9988776655', location: 'Hyderabad, Telangana' },
    { name: 'Singh Exports Ltd', email: 'exports@singh.co.in', contact: '9876501234', location: 'Mumbai, Maharashtra' },
    { name: 'Gupta textile Vendors', email: 'contact@guptatextiles.in', contact: '9112233445', location: 'Surat, Gujarat' },
    { name: 'Desai Enterprises', email: 'admin@desaient.in', contact: '9001122334', location: 'Pune, Maharashtra' },
    { name: 'Verma Mart', email: 'sales@vermamart.in', contact: '9887766554', location: 'Indore, MP' },
    { name: 'Teja Merchants', email: 'info@tejamerchants.com', contact: '9776655443', location: 'Chennai, TN' },
    { name: 'Sharma Wholesalers', email: 'sharma@wholesalers.in', contact: '9665544332', location: 'Jaipur, Rajasthan' },
    { name: 'Malhotra Global', email: 'global@malhotra.com', contact: '9554433221', location: 'Chandigarh, Punjab' },
    { name: 'Joshi Electricals', email: 'joshi@electricals.in', contact: '9443322110', location: 'Nagpur, MH' },
    { name: 'Bangalore Components', email: 'hub@blrcomponents.in', contact: '9332211009', location: 'Bengaluru, KA' },
    { name: 'Pune Precision', email: 'parts@puneprecision.in', contact: '9221100998', location: 'Pune, MH' },
    { name: 'Kolkata Leather', email: 'works@kolkataleather.in', contact: '9110099887', location: 'Kolkata, WB' },
    { name: 'Pharma Solutions', email: 'sol@pharmasolutions.in', contact: '9009988776', location: 'Hyderabad, TS' }
  ];
  const suppliers = await Promise.all(supplierSources.map(s => prisma.supplier.create({ data: { ...s, status: Status.ACTIVE } })));

  console.log('--- Seeding 15 Buyers ---');
  const buyerSources = [
    { name: 'Creative Solutions', email: 'biz@creativesol.com', contact: '9820012345', gstin: '27AAACR1234A1Z1', city: 'Mumbai', state: 'MH' },
    { name: 'Modern Traders', email: 'info@modern.in', contact: '9123456780', gstin: '24BCDPQ5678B1Z2', city: 'Ahmedabad', state: 'GJ' },
    { name: 'Elite Retailers', email: 'sales@eliteretail.in', contact: '9988776655', gstin: '07AAAFE9012C1Z3', city: 'Delhi', state: 'DL' },
    { name: 'Southern Dist Co', email: 'dist@southco.in', contact: '9776655443', gstin: '33AABCS3456D1Z4', city: 'Chennai', state: 'TN' },
    { name: 'High-Tech Systems', email: 'tech@hightech.in', contact: '9554433221', gstin: '29AAACH7890E1Z5', city: 'Bengaluru', state: 'KA' },
    { name: 'Northern Power', email: 'admin@northpower.in', contact: '9443322110', gstin: '03AAACN5678F1Z6', city: 'Ludhiana', state: 'PB' },
    { name: 'Western Fasteners', email: 'sales@westfast.in', contact: '9332211009', gstin: '27AABCF1234G1Z7', city: 'Nashik', state: 'MH' },
    { name: 'Central Mall Chain', email: 'ops@centralmalls.com', contact: '9221100998', gstin: '09AAACC4567H1Z8', city: 'Lucknow', state: 'UP' },
    { name: 'Urban Life Styles', email: 'hello@urbanlife.in', contact: '9110099887', gstin: '19AAACU9012I1Z9', city: 'Kolkata', state: 'WB' },
    { name: 'Metro Logistics', email: 'move@metrolog.in', contact: '9009988776', gstin: '24AAACM3456J1ZA', city: 'Surat', state: 'GJ' },
    { name: 'Apex Construction', email: 'build@apex.in', contact: '8998877665', gstin: '36AAACA7890K1ZB', city: 'Warangal', state: 'TS' },
    { name: 'Global Soft Tech', email: 'dev@globalsoft.in', contact: '8887766554', gstin: '29AAACG1234L1ZC', city: 'Mysuru', state: 'KA' },
    { name: 'Radiant Health', email: 'care@radiant.in', contact: '8776655443', gstin: '32AAACR5678M1ZD', city: 'Kochi', state: 'KL' },
    { name: 'Prime Education', email: 'trust@primeedu.in', contact: '8665544332', gstin: '08AAACP9012N1ZE', city: 'Kota', state: 'RJ' },
    { name: 'Zenith Hospitality', email: 'stay@zenith.in', contact: '8554433221', gstin: '05AAACZ3456O1ZF', city: 'Dehradun', state: 'UK' }
  ];
  const buyers = await Promise.all(buyerSources.map(b => prisma.buyer.create({ data: { ...b, location: `${b.city}, ${b.state}`, country: 'India', status: Status.ACTIVE } })));

  console.log('--- Seeding 20 Products ---');
  const productSources = [
    { sku: 'LAP-HP-01', name: 'HP Pavilion 15', category: 'Laptops', price: 58000, hsn: '8471', gst: 18 },
    { sku: 'MOU-LOG-02', name: 'Logitech Master 3S', category: 'Peripherals', price: 9500, hsn: '8471', gst: 18 },
    { sku: 'MON-DEL-03', name: 'Dell 27" 4K', category: 'Monitors', price: 34000, hsn: '8528', gst: 18 },
    { sku: 'CHA-STC-04', name: 'Steelcase Gesture', category: 'Furniture', price: 48000, hsn: '9403', gst: 12 },
    { sku: 'AUD-SON-05', name: 'Sony WH-1000XM5', category: 'Audio', price: 29500, hsn: '8518', gst: 18 },
    { sku: 'TAB-APL-06', name: 'iPad Pro 11"', category: 'Tablets', price: 72000, hsn: '8471', gst: 18 },
    { sku: 'SSD-SAM-07', name: 'Samsung T7 1TB', category: 'Storage', price: 9000, hsn: '8523', gst: 18 },
    { sku: 'AUD-BOS-08', name: 'Bose QC45', category: 'Audio', price: 26000, hsn: '8518', gst: 18 },
    { sku: 'CHA-HER-09', name: 'Aeron Chair', category: 'Furniture', price: 125000, hsn: '9403', gst: 12 },
    { sku: 'TAB-WAC-10', name: 'Intuos Pro', category: 'Design', price: 24000, hsn: '8471', gst: 18 },
    { sku: 'MIC-BLU-11', name: 'Yeti Nano', category: 'Audio', price: 8500, hsn: '8518', gst: 18 },
    { sku: 'KEY-KRO-12', name: 'Keychron K2', category: 'Peripherals', price: 7500, hsn: '8471', gst: 18 },
    { sku: 'STA-LAM-13', name: 'Philips Hue Lamp', category: 'Lighting', price: 4500, hsn: '9405', gst: 12 },
    { sku: 'UPS-APC-14', name: 'APC 1.1kVA', category: 'Power', price: 6500, hsn: '8504', gst: 18 },
    { sku: 'CAM-LOG-15', name: 'Brio 4K', category: 'Peripherals', price: 16000, hsn: '8525', gst: 18 },
    { sku: 'PRN-CAN-16', name: 'Canon G3010', category: 'Printers', price: 14500, hsn: '8443', gst: 18 },
    { sku: 'CAB-BEL-17', name: 'Belkin Dock', category: 'Accessories', price: 18000, hsn: '8517', gst: 18 },
    { sku: 'STG-SEA-18', name: 'IronWolf 4TB', category: 'Storage', price: 11000, hsn: '8523', gst: 18 },
    { sku: 'MON-BEN-19', name: 'BenQ Designer 32"', category: 'Monitors', price: 42000, hsn: '8528', gst: 18 },
    { sku: 'LAP-APL-20', name: 'MacBook Air M3', category: 'Laptops', price: 104000, hsn: '8471', gst: 18 }
  ];
  const products = await Promise.all(productSources.map((p, i) => prisma.product.create({ 
    data: { sku: p.sku, name: p.name, category: p.category, price: p.price, hsnSac: p.hsn, gstRate: p.gst, stock: 100, status: Status.ACTIVE, supplierId: suppliers[i % suppliers.length].id } 
  })));

  console.log('--- Seeding 25 Invoices ---');
  const invoiceStatuses: InvoiceStatus[] = ['PAID', 'PARTIAL', 'UNPAID', 'DRAFT'];
  for (let i = 0; i < 25; i++) {
    const buyer = buyers[i % buyers.length];
    const status = invoiceStatuses[i % invoiceStatuses.length];
    const itemProducts = [products[i % products.length], products[(i + 1) % products.length]];
    let subtotal = 0, tax = 0;
    const items = itemProducts.map(p => {
      const lineTotal = p.price;
      const lineTax = (lineTotal * p.gstRate) / 100;
      subtotal += lineTotal; tax += lineTax;
      return { productId: p.id, name: p.name, qty: 1, unitPrice: p.price, taxPercent: p.gstRate, total: lineTotal + lineTax };
    });
    const totalAmount = subtotal + tax;
    const paidAmount = status === 'PAID' ? totalAmount : status === 'PARTIAL' ? totalAmount / 3 : 0;
    await prisma.invoice.create({
      data: {
        invoiceNumber: status !== 'DRAFT' ? `INV-2026-${String(i + 100).padStart(5, '0')}` : null,
        buyerId: buyer.id, status, paymentType: 'BANK_TRANSFER', subtotal, taxAmount: tax, totalAmount, paidAmount, balanceAmount: totalAmount - paidAmount,
        invoiceDate: new Date(Date.now() - (i * 24 * 60 * 60 * 1000)),
        items: { create: items },
        payments: paidAmount > 0 ? { create: [{ amount: paidAmount, method: 'BANK_TRANSFER', reference: `TXN-${i + 100}` }] } : undefined
      }
    });
  }
  console.log('✅ 15 Suppliers, 15 Buyers, 20 Products, 25 Invoices seeded!');
}

main().catch(console.error).finally(() => prisma.$disconnect());

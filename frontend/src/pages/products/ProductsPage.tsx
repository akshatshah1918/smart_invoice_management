import React, { useEffect, useState, useCallback, useMemo } from 'react';
import { Layout } from '../../components/layout/Layout';
import { DataTable } from '../../components/ui/DataTable';
import { KpiCard } from '../../components/ui/KpiCard';
import { Modal } from '../../components/ui/Modal';
import { Badge } from '../../components/ui/Badge';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { SearchableSelect } from '../../components/ui/SearchableSelect';
import { api } from '../../lib/api';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../components/ui/ToastContext';
import { Package, Layers, AlertTriangle, DollarSign, Pencil, RotateCcw, Trash2, Archive } from 'lucide-react';

/* ───── Types ───── */

type ProductRow = {
  id: number;
  sku: string;
  name: string;
  category?: string;
  supplierId?: number;
  supplier?: { name: string | null } | null;
  price: number;
  stock: number;
  hsnSac?: string;
  status: string;
  createdAt: string;
};

type ProductStats = {
  totalProducts: number;
  totalStock: number;
  lowStockItems: number;
  averagePrice: number;
};

type PaginatedResponse<T> = {
  data: T[];
  total: number;
  page: number;
  totalPages: number;
};

type SupplierRow = {
  id: number;
  name: string;
};

type FormData = {
  sku: string;
  name: string;
  category: string;
  description: string;
  price: string;
  stock: string;
  supplierId: string;
  hsnSac: string;
  taxType: 'With Tax' | 'Without Tax';
  taxRate: string;
};

type FormErrors = Partial<Record<keyof FormData, string>>;

const EMPTY_FORM: FormData = {
  sku: '',
  name: '',
  category: '',
  description: '',
  price: '',
  stock: '',
  supplierId: '',
  hsnSac: '',
  taxType: 'Without Tax',
  taxRate: '18%',
};

/* ───── Helpers ───── */

/** Generate a random SKU */
const generateSKU = (): string => {
  const randomNum = Math.floor(10000 + Math.random() * 90000);
  return `PRD-${randomNum}`;
};

const HSN_SAC_RE = /^(\d{6}|\d{8})$/;

/* ───── Validation ───── */

const validate = (f: FormData): FormErrors => {
  const e: FormErrors = {};
  if (!f.name.trim()) e.name = 'Product Name is required';
  if (!f.sku.trim()) e.sku = 'SKU is required';
  if (!f.price.trim() || isNaN(Number(f.price))) e.price = 'Valid price is required';
  if (!f.stock.trim() || isNaN(Number(f.stock))) e.stock = 'Valid stock is required';

  if (f.hsnSac.trim() && !HSN_SAC_RE.test(f.hsnSac.trim())) {
    e.hsnSac = 'HSN/SAC must be 6 or 8 digits';
  }
  return e;
};

/* ───── Section Divider ───── */

const Section: React.FC<{ title: string; children: React.ReactNode }> = ({ title, children }) => (
  <div className="space-y-4">
    <div className="flex items-center gap-3">
      <h3 className="text-sm font-semibold text-slate-700 whitespace-nowrap">{title}</h3>
      <div className="flex-1 h-px bg-slate-200" />
    </div>
    {children}
  </div>
);

/* ───── Input Field ───── */

const Field: React.FC<{
  label: string;
  name: string;
  value: string;
  onChange?: (v: string) => void;
  required?: boolean;
  error?: string;
  type?: string;
  placeholder?: string;
  disabled?: boolean;
  as?: 'input' | 'textarea' | 'select';
  options?: { label: string; value: string }[];
  step?: string;
  rows?: number;
}> = ({ label, name, value, onChange, required, error, type = 'text', placeholder, disabled, as = 'input', options, step, rows }) => (
  <div className="space-y-1">
    <label htmlFor={name} className="block text-xs font-medium text-slate-600">
      {label}
      {required && <span className="text-red-500 ml-0.5">*</span>}
    </label>
    {as === 'textarea' ? (
      <textarea
        id={name}
        value={value}
        onChange={(e) => onChange?.(e.target.value)}
        placeholder={placeholder}
        disabled={disabled}
        rows={rows || 3}
        className={`w-full px-3 py-2 rounded-lg border text-sm focus:outline-none focus:ring-2 focus:ring-primary-100 focus:border-primary-400 ${error ? 'border-red-300' : 'border-slate-200'
          } ${disabled ? 'bg-slate-50 text-slate-500 cursor-not-allowed' : 'bg-white'}`}
      />
    ) : as === 'select' ? (
      <select
        id={name}
        value={value}
        onChange={(e) => onChange?.(e.target.value)}
        disabled={disabled}
        className={`w-full px-3 py-2 rounded-lg border text-sm focus:outline-none focus:ring-2 focus:ring-primary-100 focus:border-primary-400 ${error ? 'border-red-300' : 'border-slate-200'
          } ${disabled ? 'bg-slate-50 text-slate-500 cursor-not-allowed' : 'bg-white'}`}
      >
        {options?.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    ) : (
      <input
        id={name}
        type={type}
        value={value}
        onChange={(e) => onChange?.(e.target.value)}
        placeholder={placeholder}
        disabled={disabled}
        step={step}
        className={`w-full px-3 py-2 rounded-lg border text-sm focus:outline-none focus:ring-2 focus:ring-primary-100 focus:border-primary-400 ${error ? 'border-red-300' : 'border-slate-200'
          } ${disabled ? 'bg-slate-50 text-slate-500 cursor-not-allowed' : 'bg-white'}`}
      />
    )}
    {error && <p className="text-xs text-red-500">{error}</p>}
  </div>
);

/* ───── Component ───── */

export const ProductsPage: React.FC = () => {
  const [rows, setRows] = useState<ProductRow[]>([]);
  const [stats, setStats] = useState<ProductStats | null>(null);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [showArchived, setShowArchived] = useState(false);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(false);
  const [openModal, setOpenModal] = useState(false);
  const [editing, setEditing] = useState<ProductRow | null>(null);

  // Suppliers for dropdown
  const [suppliers, setSuppliers] = useState<SupplierRow[]>([]);

  // Form state
  const [form, setForm] = useState<FormData>(EMPTY_FORM);
  const [errors, setErrors] = useState<FormErrors>({});
  const [touched, setTouched] = useState(false);
  const [confirmConfig, setConfirmConfig] = useState<{ title: string; description: string; action: () => void } | null>(null);

  const { hasPermission } = useAuth();
  const { showToast } = useToast();

  /* ── Form helpers ── */

  const setField = useCallback(
    <K extends keyof FormData>(key: K, value: FormData[K]) => {
      setForm((prev) => ({ ...prev, [key]: value }));
    },
    [],
  );

  const resetForm = useCallback(() => {
    setForm({ ...EMPTY_FORM, sku: generateSKU() });
    setErrors({});
    setTouched(false);
  }, []);

  const parseForEdit = useCallback((product: ProductRow): FormData => {
    return {
      sku: product.sku ?? '',
      name: product.name ?? '',
      category: product.category ?? '',
      description: '', // Not in DB
      price: product.price?.toString() ?? '',
      stock: product.stock?.toString() ?? '',
      supplierId: product.supplierId?.toString() ?? '',
      hsnSac: product.hsnSac ?? '',
      taxType: 'Without Tax', // UI Only
      taxRate: '18%', // UI Only
    };
  }, []);

  const openAdd = useCallback(() => {
    setEditing(null);
    resetForm();
    setOpenModal(true);
  }, [resetForm]);

  const openEdit = useCallback(
    (row: ProductRow) => {
      setEditing(row);
      setForm(parseForEdit(row));
      setErrors({});
      setTouched(false);
      setOpenModal(true);
    },
    [parseForEdit],
  );

  const closeModal = useCallback(() => {
    setOpenModal(false);
    setEditing(null);
    resetForm();
  }, [resetForm]);

  /* ── Fetchers ── */

  const fetchStats = async () => {
    try {
      const res = await api.get<ProductStats>('/products/stats');
      setStats(res.data);
    } catch {
      /* silent */
    }
  };

  const fetchSuppliers = async () => {
    try {
      // Fetch all active suppliers for dropdown
      const res = await api.get<PaginatedResponse<SupplierRow>>('/suppliers', {
        params: { status: 'ACTIVE', limit: 1000 },
      });
      setSuppliers(res.data.data);
    } catch {
      /* silent */
    }
  };

  const fetchProducts = async () => {
    setLoading(true);
    try {
      const res = await api.get<PaginatedResponse<ProductRow>>('/products', {
        params: {
          search,
          status: showArchived ? 'ARCHIVED' : 'ACTIVE',
          page,
          limit: pageSize,
        },
      });
      setRows(res.data.data);
      setTotal(res.data.total);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchStats();
    fetchSuppliers();
  }, []);

  useEffect(() => {
    fetchProducts();
  }, [search, showArchived, page, pageSize]);

  useEffect(() => {
    if (touched) setErrors(validate(form));
  }, [form, touched]);

  /* ── CRUD Handlers ── */

  const handleArchive = async (row: ProductRow) => {
    setConfirmConfig({
      title: 'Archive Product',
      description: 'Are you sure you want to archive this item?',
      action: async () => {
        await api.patch(`/products/${row.id}/archive`);
        showToast('Product archived');
        fetchProducts();
        fetchStats();
      }
    });
  };

  const handleRestore = async (row: ProductRow) => {
    await api.patch(`/products/${row.id}/restore`);
    showToast('Product restored');
    fetchProducts();
    fetchStats();
  };

  const handleDelete = async (row: ProductRow) => {
    setConfirmConfig({
      title: 'Delete Product',
      description: 'Are you sure you want to delete this item? This action cannot be undone.',
      action: async () => {
        await api.delete(`/products/${row.id}`);
        showToast('Product deleted');
        fetchProducts();
        fetchStats();
      }
    });
  };

  const handleSave = async () => {
    setTouched(true);
    const errs = validate(form);
    setErrors(errs);
    if (Object.keys(errs).length > 0) return;

    const payload = {
      sku: form.sku.trim(),
      name: form.name.trim(),
      category: form.category.trim() || null,
      price: Number(form.price),
      stock: Number(form.stock),
      supplierId: form.supplierId ? Number(form.supplierId) : null,
      hsnSac: form.hsnSac.trim() || null,
      // description, taxType, taxRate are intentionally omitted from payload since they aren't in the schema
    };

    if (editing) {
      await api.put(`/products/${editing.id}`, payload);
      showToast('Product updated');
    } else {
      await api.post('/products', payload);
      showToast('Product created');
    }
    closeModal();
    fetchProducts();
    fetchStats();
  };

  const isValid = useMemo(() => Object.keys(validate(form)).length === 0, [form]);

  const supplierOptions = useMemo(() => {
    return suppliers.map((s) => ({ label: s.name, value: String(s.id) }));
  }, [suppliers]);

  /* ── Render ── */

  const formatCurrency = (val: number) => {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      minimumFractionDigits: 2,
    }).format(val);
  };

  return (
    <Layout>
      <div className="space-y-6">

        {/* ── KPI Cards ── */}
        <div className="grid grid-cols-4 gap-4">
          <KpiCard
            label="Total Products"
            value={stats?.totalProducts ?? '–'}
            color="#6366f1"
            icon={<Package size={24} />}
          />
          <KpiCard
            label="Total Stock"
            value={stats?.totalStock ?? '–'}
            color="#3b82f6"
            icon={<Layers size={24} />}
          />
          <KpiCard
            label="Low Stock Items"
            value={stats?.lowStockItems ?? '–'}
            color="#ef4444"
            icon={<AlertTriangle size={24} />}
          />
          <KpiCard
            label="Average Price"
            value={stats?.averagePrice ? formatCurrency(stats.averagePrice) : '–'}
            color="#10b981"
            icon={<DollarSign size={24} />}
          />
        </div>

        {/* ── Header / Toolbar ── */}
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">Products</h2>
            <p className="text-xs text-slate-400">Manage product catalog, stock, and pricing.</p>
          </div>
          {hasPermission('product.create') && (
            <button
              onClick={openAdd}
              className="px-4 py-2 rounded-lg text-sm font-medium bg-primary-600 text-white hover:bg-primary-500 transition-colors shadow-sm"
            >
              + Add Product
            </button>
          )}
        </div>

        {/* ── Table ── */}
        {loading && <p className="text-xs text-slate-400">Loading...</p>}
        <DataTable<ProductRow>
          columns={[
            { key: 'sku', header: 'SKU' },
            { key: 'name', header: 'Product Name' },
            { key: 'category', header: 'Category' },
            { key: 'supplier', header: 'Supplier', render: (row) => row.supplier?.name ?? '—' },
            {
              key: 'price',
              header: 'Price',
              render: (row) => formatCurrency(row.price),
            },
            {
              key: 'stock',
              header: 'Stock',
              render: (row) => {
                const stock = row.stock;
                let variant: 'green' | 'purple' | 'red' = 'green';
                let label = `In Stock (${stock})`;
                if (stock < 5) {
                  variant = 'red';
                  label = `Low (${stock})`;
                } else if (stock < 10) {
                  variant = 'purple';
                  label = `Medium (${stock})`;
                }
                return <Badge label={label} variant={variant} />;
              },
            },
            { key: 'hsnSac', header: 'HSN/SAC', render: (row) => row.hsnSac || '—' },
          ]}
          data={rows}
          total={total}
          page={page}
          pageSize={pageSize}
          onPageChange={setPage}
          onPageSizeChange={(size) => {
            setPageSize(size);
            setPage(1);
          }}
          showArchived={showArchived}
          onShowArchivedChange={(v) => {
            setShowArchived(v);
            setPage(1);
          }}
          searchableFields={['sku', 'name', 'category'] as any}
          onSearchChange={(v) => {
            setSearch(v);
            setPage(1);
          }}
          actions={(row) => (
            <div className="flex items-center gap-2">
              {hasPermission('product.update') && (
                <button
                  onClick={() => openEdit(row)}
                  className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-700 transition-colors"
                  title="Edit Product"
                >
                  <Pencil size={16} />
                </button>
              )}
              {row.status === 'ACTIVE' && hasPermission('product.archive') && (
                <button
                  onClick={() => handleArchive(row)}
                  className="p-1.5 rounded-lg text-amber-600 hover:bg-amber-50 transition-colors"
                  title="Archive Product"
                >
                  <Archive size={16} />
                </button>
              )}
              {row.status === 'ARCHIVED' && hasPermission('product.restore') && (
                <button
                  onClick={() => handleRestore(row)}
                  className="p-1.5 rounded-lg text-emerald-600 hover:bg-emerald-50 transition-colors"
                  title="Restore Product"
                >
                  <RotateCcw size={16} />
                </button>
              )}
              {hasPermission('product.delete') && (
                <button
                  onClick={() => handleDelete(row)}
                  className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 transition-colors"
                  title="Delete Product"
                >
                  <Trash2 size={16} />
                </button>
              )}
            </div>
          )}
        />
      </div>

      {/* ═══════════════════════════════════════════════
          Professional Add / Edit Product Modal
         ═══════════════════════════════════════════════ */}
      <Modal
        open={openModal}
        title={editing ? '✏️ Edit Product' : '+ Add New Product'}
        subtitle={
          editing
            ? 'Update the product details below'
            : 'Fill in the details to create a new product'
        }
        headerClassName="rounded-t-xl bg-gradient-to-r from-indigo-600 to-blue-500"
        size="lg"
        onClose={closeModal}
      >
        <div className="space-y-6">

          {/* ── Section 1: Product Details ── */}
          <Section title="Product Details">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Field
                label="SKU"
                name="sku"
                value={form.sku}
                disabled
                placeholder="Auto-generated"
              />
              <Field
                label="Product Name"
                name="productName"
                value={form.name}
                onChange={(v) => setField('name', v)}
                required
                error={touched ? errors.name : undefined}
                placeholder="Headphones, Notebook, etc."
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Field
                label="Category"
                name="category"
                value={form.category}
                onChange={(v) => setField('category', v)}
                placeholder="Electronics, Stationery, etc."
              />
            </div>
            <Field
              label="Description"
              name="description"
              as="textarea"
              value={form.description}
              onChange={(v) => setField('description', v)}
              placeholder="Product description (Optional)"
            />
          </Section>

          {/* ── Section 2: Pricing & Inventory ── */}
          <Section title="Pricing & Inventory">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <Field
                label="Price (₹)"
                name="price"
                type="number"
                value={form.price}
                onChange={(v) => setField('price', v)}
                required
                error={touched ? errors.price : undefined}
                placeholder="0.00"
              />
              <Field
                label="Stock Level"
                name="stock"
                type="number"
                value={form.stock}
                onChange={(v) => setField('stock', Math.floor(Number(v)).toString())}
                required
                error={touched ? errors.stock : undefined}
                placeholder="0"
                step="1"
              />
              <Field
                label="HSN/SAC Code"
                name="hsnSac"
                value={form.hsnSac}
                onChange={(v) => setField('hsnSac', v)}
                error={touched ? errors.hsnSac : undefined}
                placeholder="6 or 8 digits"
              />
            </div>
          </Section>

          {/* ── Section 3: Supplier ── */}
          <Section title="Supplier">
            <div className="max-w-md">
              <SearchableSelect
                label="Select Supplier"
                options={supplierOptions}
                value={form.supplierId}
                onChange={(v) => setField('supplierId', v)}
                placeholder="Search suppliers..."
              />
            </div>
          </Section>

          {/* ── Section 4: Tax Configuration ── */}
          <Section title="Tax Configuration">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Field
                label="Tax Type"
                name="taxType"
                as="select"
                value={form.taxType}
                onChange={(v: any) => setField('taxType', v)}
                options={[
                  { label: 'With Tax', value: 'With Tax' },
                  { label: 'Without Tax', value: 'Without Tax' },
                ]}
              />
              {form.taxType === 'With Tax' && (
                <Field
                  label="Tax Rate"
                  name="taxRate"
                  as="select"
                  value={form.taxRate}
                  onChange={(v) => setField('taxRate', v)}
                  options={[
                    { label: '0%', value: '0%' },
                    { label: '5%', value: '5%' },
                    { label: '18% (Standard)', value: '18%' },
                    { label: '40%', value: '40%' },
                  ]}
                />
              )}
            </div>
          </Section>

          {/* ── Footer ── */}
          <div className="flex justify-end gap-3 pt-4 border-t border-slate-100">
            <button
              type="button"
              onClick={closeModal}
              className="px-4 py-2 rounded-lg text-sm font-medium border border-slate-200 text-slate-700 hover:bg-slate-50 transition-colors"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleSave}
              disabled={touched && !isValid}
              className="px-5 py-2 rounded-lg text-sm font-medium bg-indigo-600 text-white hover:bg-indigo-500 disabled:opacity-50 disabled:cursor-not-allowed transition-colors shadow-sm"
            >
              {editing ? 'Update Product' : 'Save Product'}
            </button>
          </div>
        </div>
      </Modal>

      {/* Confirmation Modal */}
      <ConfirmDialog
        open={!!confirmConfig}
        title={confirmConfig?.title || ''}
        description={confirmConfig?.description}
        onClose={() => setConfirmConfig(null)}
        onConfirm={() => {
          if (confirmConfig) confirmConfig.action();
          setConfirmConfig(null);
        }}
      />
    </Layout>
  );
};

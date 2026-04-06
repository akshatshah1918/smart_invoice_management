import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { Layout } from '../../components/layout/Layout';
import { KpiCard } from '../../components/ui/KpiCard';
import { Badge } from '../../components/ui/Badge';
import { api } from '../../lib/api';
import { useToast } from '../../components/ui/ToastContext';
import {
  FileText,
  DollarSign,
  Clock,
  CheckCircle2,
  Search,
  ChevronLeft,
  ChevronRight,
  ArrowUpDown,
  PencilLine,
  Eye,
  Inbox
} from 'lucide-react';

// ─── Types ──────────────────────────────────────────────────────────────────

type InvoiceStatus = 'DRAFT' | 'UNPAID' | 'PARTIAL' | 'PAID';

type OrderRow = {
  id: number;
  invoiceNumber: string | null;
  status: InvoiceStatus;
  totalAmount: number;
  invoiceDate: string | null;
  buyer: { id: number; name: string } | null;
  // Though named 'invoiceDate', conceptually it acts as the Order Date here
};

type OrdersKpiData = {
  totalOrders: number;
  totalAmount: number;
  processingCount: number;
  completedCount: number;
};

type Pagination = {
  data: OrderRow[];
  total: number;
  page: number;
  totalPages: number;
};

// ─── Helpers ────────────────────────────────────────────────────────────────

const fmtFull = (n: number) =>
  new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', minimumFractionDigits: 2 }).format(n);

const fmtDate = (s: string | null) => {
  if (!s) return '—';
  return new Date(s).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
};

const statusVariant: Record<InvoiceStatus, 'green' | 'purple' | 'red' | 'gray'> = {
  PAID: 'green',
  PARTIAL: 'purple',
  UNPAID: 'red',
  DRAFT: 'gray', // Actually mapped below to handle visually (gray/yellow, red, yellow, green)
};

const customBadgeVariant = (status: InvoiceStatus) => {
    switch(status) {
        case 'PAID': return 'green';
        case 'PARTIAL': return 'purple'; // we could use yellow if available in Badge component, but 'purple' or existing mapping works. 
        case 'UNPAID': return 'red';
        case 'DRAFT': return 'gray';
        default: return 'gray';
    }
}

// ─── Skeleton Row ──────────────────────────────────────────────────────────

const SkeletonRow: React.FC = () => (
  <tr className="border-t border-slate-100">
    {Array.from({ length: 7 }).map((_, i) => (
      <td key={i} className="px-4 py-3">
        <div className="h-3 bg-slate-100 rounded animate-pulse" style={{ width: `${40 + (i % 3) * 20}%` }} />
      </td>
    ))}
  </tr>
);

// ─── Main Component ─────────────────────────────────────────────────────────

export const OrdersPage: React.FC = () => {
  const { showToast } = useToast();
  const navigate = useNavigate();

  // State
  const [rows, setRows] = useState<OrderRow[]>([]);
  const [kpis, setKpis] = useState<OrdersKpiData | null>(null);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [pageSize] = useState(10);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(false);

  // Filters
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [sortBy, setSortBy] = useState('createdAt');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');

  // Debounce search
  const searchTimer = useRef<ReturnType<typeof setTimeout>>();
  const handleSearchChange = (v: string) => {
    setSearch(v);
    clearTimeout(searchTimer.current);
    searchTimer.current = setTimeout(() => { setDebouncedSearch(v); setPage(1); }, 400);
  };

  // Fetch KPIs
  const fetchKpis = useCallback(async () => {
    try {
      const res = await api.get<OrdersKpiData>('/invoices/orders-analytics');
      setKpis(res.data);
    } catch { /* silent */ }
  }, []);

  // Fetch Orders (Invoices)
  const fetchOrders = useCallback(async () => {
    setLoading(true);
    try {
      const params: Record<string, string> = { page: String(page), limit: String(pageSize), sortBy, sortDir };
      if (debouncedSearch) params.search = debouncedSearch;

      const res = await api.get<Pagination>('/invoices', { params });
      setRows(res.data.data);
      setTotal(res.data.total);
      setTotalPages(res.data.totalPages);
    } catch {
      showToast('Failed to load orders');
    } finally {
      setLoading(false);
    }
  }, [page, pageSize, debouncedSearch, sortBy, sortDir]);

  useEffect(() => { fetchKpis(); }, [fetchKpis]);
  useEffect(() => { fetchOrders(); }, [fetchOrders]);

  const toggleSort = (field: string) => {
    if (sortBy === field) {
      setSortDir(d => d === 'asc' ? 'desc' : 'asc');
    } else {
      setSortBy(field);
      setSortDir('desc');
    }
    setPage(1);
  };

  const handleEdit = (id: number) => {
    navigate(`/invoices/${id}/edit`);
  };

  const handleViewPdf = async (id: number) => {
    try {
      const res = await api.get(`/invoices/${id}/pdf`, { responseType: 'blob' });
      const blob = new Blob([res.data], { type: 'application/pdf' });
      const url = URL.createObjectURL(blob);
      window.open(url, '_blank');
    } catch {
      showToast('Failed to view PDF');
    }
  };

  const SortHeader: React.FC<{ field: string; label: string; align?: string }> = ({ field, label, align }) => (
    <th
      onClick={() => toggleSort(field)}
      className={`px-4 py-2.5 text-xs font-semibold text-blue-600 uppercase tracking-wide cursor-pointer hover:text-blue-800 transition-colors select-none ${align === 'right' ? 'text-right' : align === 'center' ? 'text-center' : 'text-left'}`}
    >
      <span className={`inline-flex items-center gap-1 ${align === 'right' ? 'justify-end' : align === 'center' ? 'justify-center' : 'justify-start'} w-full`}>
        {label}
        <ArrowUpDown size={11} className={sortBy === field ? 'opacity-100 text-blue-600' : 'opacity-30'} />
      </span>
    </th>
  );

  return (
    <Layout>
      <div className="space-y-6">

        {/* ── KPI Cards ── */}
        <div className="grid grid-cols-4 gap-4">
          <KpiCard
            label="Total Orders"
            value={kpis?.totalOrders ?? '—'}
            gradient="linear-gradient(135deg,#3b82f6,#2563eb)"
            icon={<FileText size={20} />}
          />
          <KpiCard
            label="Total Amount"
            value={kpis ? fmtFull(kpis.totalAmount) : '—'}
            gradient="linear-gradient(135deg,#10b981,#059669)"
            icon={<DollarSign size={20} />}
          />
          <KpiCard
            label="Processing"
            value={kpis?.processingCount ?? '—'}
            gradient="linear-gradient(135deg,#f59e0b,#d97706)"
            icon={<Clock size={20} />}
          />
          <KpiCard
            label="Completed"
            value={kpis?.completedCount ?? '—'}
            gradient="linear-gradient(135deg,#8b5cf6,#7c3aed)"
            icon={<CheckCircle2 size={20} />}
          />
        </div>

        {/* ── Page Header ── */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-xl font-bold text-slate-900">Orders</h1>
            <p className="text-xs text-slate-400 mt-0.5">Manage and track all generated orders tracking invoices.</p>
          </div>
        </div>

        {/* ── Main Card ── */}
        <div className="bg-white rounded-xl shadow-sm border border-slate-100">

          {/* Filter Row */}
          <div className="flex flex-wrap gap-3 px-4 py-3 border-b border-slate-100">
            <div className="relative flex-1 min-w-[200px]">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                value={search}
                onChange={e => handleSearchChange(e.target.value)}
                placeholder="Search orders by invoice No or buyer…"
                className="w-full pl-8 pr-3 py-2 rounded-lg border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-100 focus:border-indigo-400"
              />
            </div>
            {debouncedSearch && (
              <button
                onClick={() => { setSearch(''); setDebouncedSearch(''); setPage(1); }}
                className="px-3 py-2 rounded-lg text-xs text-slate-500 border border-slate-200 hover:bg-slate-50 transition-colors"
              >
                Clear
              </button>
            )}
          </div>

          {/* Table */}
          <div className="overflow-x-auto">
            <table className="min-w-full text-sm">
              <thead className="bg-slate-50/80">
                <tr>
                  <SortHeader field="invoiceNumber" label="Order / Invoice No" />
                  <SortHeader field="invoiceDate" label="Date" />
                  <SortHeader field="buyerName" label="Buyer" />
                  <th className="px-4 py-2.5 text-xs font-semibold text-blue-600 uppercase tracking-wide text-left">Supplier</th>
                  <SortHeader field="status" label="Status" />
                  <SortHeader field="totalAmount" label="Total" align="right" />
                  <th className="px-4 py-2.5 text-xs font-semibold text-blue-600 uppercase tracking-wide text-center">Actions</th>
                </tr>
              </thead>
              <tbody>
                {loading
                  ? Array.from({ length: 5 }).map((_, i) => <SkeletonRow key={i} />)
                  : rows.map(row => (
                    <tr key={row.id} className="border-t border-slate-100 hover:bg-slate-50/60 transition-colors">
                      <td className="px-4 py-3">
                        <span className="font-mono text-xs font-semibold text-slate-700">
                          {row.invoiceNumber ?? <span className="text-slate-400 italic">DRAFT</span>}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-500 whitespace-nowrap">
                        {fmtDate(row.invoiceDate)}
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-medium text-slate-800 text-xs">
                          {row.buyer?.name ?? <span className="text-slate-400">Walk-in</span>}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="text-slate-800 text-xs">Default Supplier</div>
                      </td>
                      <td className="px-4 py-3">
                        <Badge label={row.status} variant={customBadgeVariant(row.status)} />
                      </td>
                      <td className="px-4 py-3 text-right">
                        <span className="text-xs font-semibold text-emerald-600">{fmtFull(row.totalAmount)}</span>
                      </td>
                      <td className="px-4 py-3 text-center">
                        <div className="flex items-center justify-center gap-2">
                           {row.status === 'DRAFT' ? (
                               <button onClick={() => handleEdit(row.id)} title="Edit Draft" className="p-1.5 text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors">
                                   <PencilLine size={16} />
                               </button>
                           ) : (
                               <button onClick={() => handleViewPdf(row.id)} title="View PDF" className="p-1.5 text-slate-400 hover:text-emerald-600 hover:bg-emerald-50 rounded-lg transition-colors">
                                   <Eye size={16} />
                               </button>
                           )}
                        </div>
                      </td>
                    </tr>
                  ))}
                {!loading && rows.length === 0 && (
                  <tr>
                    <td colSpan={7} className="px-4 py-12 text-center">
                      <div className="flex flex-col items-center gap-3">
                        <Inbox size={32} className="text-slate-300" />
                        <p className="text-slate-400 text-sm">No orders found</p>
                      </div>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          {total > 0 && (
            <div className="flex items-center justify-between px-4 py-3 border-t border-slate-100 text-xs text-slate-500">
              <span>Showing {Math.min((page - 1) * pageSize + 1, total)}–{Math.min(page * pageSize, total)} of {total}</span>
              <div className="inline-flex items-center gap-1">
                <button
                  disabled={page <= 1}
                  onClick={() => setPage(p => p - 1)}
                  className="p-1.5 rounded-lg border border-slate-200 disabled:opacity-40 disabled:cursor-not-allowed hover:bg-slate-50 transition-colors"
                >
                  <ChevronLeft size={14} />
                </button>
                <span className="px-3">{page} / {totalPages}</span>
                <button
                  disabled={page >= totalPages}
                  onClick={() => setPage(p => p + 1)}
                  className="p-1.5 rounded-lg border border-slate-200 disabled:opacity-40 disabled:cursor-not-allowed hover:bg-slate-50 transition-colors"
                >
                  <ChevronRight size={14} />
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </Layout>
  );
};

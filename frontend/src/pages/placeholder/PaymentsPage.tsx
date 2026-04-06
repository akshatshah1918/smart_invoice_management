import React, { useState, useEffect, useCallback, useRef } from 'react';
import { Layout } from '../../components/layout/Layout';
import { KpiCard } from '../../components/ui/KpiCard';
import { Badge } from '../../components/ui/Badge';
import { api } from '../../lib/api';
import { useToast } from '../../components/ui/ToastContext';
import {
  DollarSign,
  TrendingUp,
  AlertCircle,
  Hash,
  Search,
  ChevronLeft,
  ChevronRight,
  ArrowUpDown,
  CreditCard,
} from 'lucide-react';

// ─── Types ──────────────────────────────────────────────────────────────────

type PaymentMethod = 'CASH' | 'CARD' | 'UPI' | 'BANK_TRANSFER' | 'CHEQUE';
type InvoiceStatus = 'DRAFT' | 'UNPAID' | 'PARTIAL' | 'PAID';

type PaymentRow = {
  id: number;
  amount: number;
  method: PaymentMethod;
  reference: string | null;
  paidAt: string;
  invoice: {
    id: number;
    invoiceNumber: string | null;
    status: InvoiceStatus;
    totalAmount: number;
    paidAmount: number;
    balanceAmount: number;
    buyer: { id: number; name: string } | null;
  };
};

type KpiData = {
  totalCollected: number;
  pendingBalance: number;
  totalRecords: number;
  avgPayment: number;
};

type Pagination = {
  data: PaymentRow[];
  total: number;
  page: number;
  totalPages: number;
};

// ─── Helpers ────────────────────────────────────────────────────────────────

const fmt = (n: number) =>
  new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(n);

const fmtFull = (n: number) =>
  new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', minimumFractionDigits: 2 }).format(n);

const fmtDate = (s: string | null) => {
  if (!s) return '—';
  return new Date(s).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
};

const fmtTime = (s: string | null) => {
  if (!s) return '';
  return new Date(s).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
};

const statusVariant: Record<string, 'green' | 'purple' | 'red' | 'gray'> = {
  PAID: 'green',
  PARTIAL: 'purple',
  UNPAID: 'red',
  DRAFT: 'gray',
};

const METHOD_OPTIONS: { label: string; value: string }[] = [
  { label: 'All Methods', value: '' },
  { label: 'Cash', value: 'CASH' },
  { label: 'Card', value: 'CARD' },
  { label: 'UPI', value: 'UPI' },
  { label: 'Bank Transfer', value: 'BANK_TRANSFER' },
  { label: 'Cheque', value: 'CHEQUE' },
];

const STATUS_OPTIONS: { label: string; value: string }[] = [
  { label: 'All Status', value: '' },
  { label: 'Paid', value: 'PAID' },
  { label: 'Partial', value: 'PARTIAL' },
];

const methodLabel = (m: string) => m.replace(/_/g, ' ');

// ─── Skeleton Row ──────────────────────────────────────────────────────────

const SkeletonRow: React.FC = () => (
  <tr className="border-t border-slate-100">
    {Array.from({ length: 8 }).map((_, i) => (
      <td key={i} className="px-4 py-3">
        <div className="h-3 bg-slate-100 rounded animate-pulse" style={{ width: `${40 + (i % 3) * 20}%` }} />
      </td>
    ))}
  </tr>
);

// ─── Main Component ─────────────────────────────────────────────────────────

export const PaymentsPage: React.FC = () => {
  const { showToast } = useToast();

  // State
  const [rows, setRows] = useState<PaymentRow[]>([]);
  const [kpis, setKpis] = useState<KpiData | null>(null);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [pageSize] = useState(10);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(false);

  // Filters
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [methodFilter, setMethodFilter] = useState('');
  const [sortBy, setSortBy] = useState('paidAt');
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
      const res = await api.get<KpiData>('/payments/analytics');
      setKpis(res.data);
    } catch { /* silent */ }
  }, []);

  // Fetch payments
  const fetchPayments = useCallback(async () => {
    setLoading(true);
    try {
      const params: Record<string, string> = { page: String(page), limit: String(pageSize), sortBy, sortDir };
      if (statusFilter) params.status = statusFilter;
      if (methodFilter) params.method = methodFilter;
      if (debouncedSearch) params.search = debouncedSearch;

      const res = await api.get<Pagination>('/payments', { params });
      setRows(res.data.data);
      setTotal(res.data.total);
      setTotalPages(res.data.totalPages);
    } catch {
      showToast('Failed to load payments');
    } finally {
      setLoading(false);
    }
  }, [page, pageSize, statusFilter, methodFilter, debouncedSearch, sortBy, sortDir]);

  useEffect(() => { fetchKpis(); }, [fetchKpis]);
  useEffect(() => { fetchPayments(); }, [fetchPayments]);

  const toggleSort = (field: string) => {
    if (sortBy === field) {
      setSortDir(d => d === 'asc' ? 'desc' : 'asc');
    } else {
      setSortBy(field);
      setSortDir('desc');
    }
    setPage(1);
  };

  const SortHeader: React.FC<{ field: string; label: string; align?: string }> = ({ field, label, align }) => (
    <th
      onClick={() => toggleSort(field)}
      className={`px-4 py-2.5 text-xs font-semibold text-blue-600 uppercase tracking-wide cursor-pointer hover:text-blue-800 transition-colors select-none ${align === 'right' ? 'text-right' : 'text-left'}`}
    >
      <span className="inline-flex items-center gap-1">
        {label}
        <ArrowUpDown size={11} className={sortBy === field ? 'opacity-100' : 'opacity-30'} />
      </span>
    </th>
  );

  return (
    <Layout>
      <div className="space-y-6">

        {/* ── KPI Cards ── */}
        <div className="grid grid-cols-4 gap-4">
          <KpiCard
            label="Total Collected"
            value={kpis ? fmt(kpis.totalCollected) : '—'}
            gradient="linear-gradient(135deg,#10b981,#059669)"
            icon={<DollarSign size={20} />}
          />
          <KpiCard
            label="Pending Balance"
            value={kpis ? fmt(kpis.pendingBalance) : '—'}
            gradient="linear-gradient(135deg,#f59e0b,#d97706)"
            icon={<AlertCircle size={20} />}
          />
          <KpiCard
            label="Total Records"
            value={kpis?.totalRecords ?? '—'}
            gradient="linear-gradient(135deg,#6366f1,#4f46e5)"
            icon={<Hash size={20} />}
          />
          <KpiCard
            label="Average Payment"
            value={kpis ? fmt(kpis.avgPayment) : '—'}
            gradient="linear-gradient(135deg,#8b5cf6,#7c3aed)"
            icon={<TrendingUp size={20} />}
          />
        </div>

        {/* ── Page Header ── */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-xl font-bold text-slate-900">Payment Records</h1>
            <p className="text-xs text-slate-400 mt-0.5">View and search all payment transactions</p>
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
                placeholder="Search invoice #, reference, buyer…"
                className="w-full pl-8 pr-3 py-2 rounded-lg border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-100 focus:border-indigo-400"
              />
            </div>
            <select
              value={statusFilter}
              onChange={e => { setStatusFilter(e.target.value); setPage(1); }}
              className="px-3 py-2 rounded-lg border border-slate-200 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-indigo-100 text-slate-600"
            >
              {STATUS_OPTIONS.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
            </select>
            <select
              value={methodFilter}
              onChange={e => { setMethodFilter(e.target.value); setPage(1); }}
              className="px-3 py-2 rounded-lg border border-slate-200 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-indigo-100 text-slate-600"
            >
              {METHOD_OPTIONS.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
            </select>
            {(statusFilter || methodFilter || search) && (
              <button
                onClick={() => { setStatusFilter(''); setMethodFilter(''); setSearch(''); setDebouncedSearch(''); setPage(1); }}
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
                  <th className="px-4 py-2.5 text-xs font-semibold text-blue-600 uppercase tracking-wide text-left">Invoice No</th>
                  <th className="px-4 py-2.5 text-xs font-semibold text-blue-600 uppercase tracking-wide text-left">Customer</th>
                  <th className="px-4 py-2.5 text-xs font-semibold text-blue-600 uppercase tracking-wide text-left">Status</th>
                  <SortHeader field="paidAt" label="Payment Date" />
                  <SortHeader field="amount" label="Paid Amount" align="right" />
                  <th className="px-4 py-2.5 text-xs font-semibold text-blue-600 uppercase tracking-wide text-right">Balance</th>
                  <th className="px-4 py-2.5 text-xs font-semibold text-blue-600 uppercase tracking-wide text-left">Method</th>
                  <th className="px-4 py-2.5 text-xs font-semibold text-blue-600 uppercase tracking-wide text-left">Reference</th>
                </tr>
              </thead>
              <tbody>
                {loading
                  ? Array.from({ length: 5 }).map((_, i) => <SkeletonRow key={i} />)
                  : rows.map(row => (
                    <tr key={row.id} className="border-t border-slate-100 hover:bg-slate-50/60 transition-colors">
                      <td className="px-4 py-3">
                        <span className="font-mono text-xs font-semibold text-slate-700">
                          {row.invoice.invoiceNumber ?? <span className="text-slate-400 italic">DRAFT</span>}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-medium text-slate-800 text-xs">
                          {row.invoice.buyer?.name ?? <span className="text-slate-400">Walk-in</span>}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <Badge label={row.invoice.status} variant={statusVariant[row.invoice.status] ?? 'gray'} />
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-500 whitespace-nowrap">
                        <div>{fmtDate(row.paidAt)}</div>
                        <div className="text-slate-400 text-[10px]">{fmtTime(row.paidAt)}</div>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <span className="text-xs font-semibold text-emerald-600">{fmtFull(row.amount)}</span>
                      </td>
                      <td className={`px-4 py-3 text-right text-xs font-semibold whitespace-nowrap ${row.invoice.balanceAmount > 0 ? 'text-red-500' : 'text-emerald-600'}`}>
                        {fmtFull(row.invoice.balanceAmount)}
                      </td>
                      <td className="px-4 py-3">
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-semibold bg-slate-100 text-slate-600 ring-1 ring-inset ring-slate-200">
                          <CreditCard size={10} />
                          {methodLabel(row.method)}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-500 max-w-[180px] truncate">
                        {row.reference || <span className="text-slate-300">—</span>}
                      </td>
                    </tr>
                  ))}
                {!loading && rows.length === 0 && (
                  <tr>
                    <td colSpan={8} className="px-4 py-12 text-center">
                      <div className="flex flex-col items-center gap-3">
                        <CreditCard size={32} className="text-slate-300" />
                        <p className="text-slate-400 text-sm">No payment records found</p>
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

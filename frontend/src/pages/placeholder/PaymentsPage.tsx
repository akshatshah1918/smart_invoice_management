import React, { useState, useEffect, useCallback, useRef } from 'react';
import { Layout } from '../../components/layout/Layout';
import { DataTable } from '../../components/ui/DataTable';
import { KpiCard } from '../../components/ui/KpiCard';
import { Badge } from '../../components/ui/Badge';
import { api } from '../../lib/api';
import { useToast } from '../../components/ui/ToastContext';
import {
  DollarSign,
  TrendingUp,
  AlertCircle,
  Hash,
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

// ─── Main Component ─────────────────────────────────────────────────────────

export const PaymentsPage: React.FC = () => {
  const { showToast } = useToast();

  // State
  const [rows, setRows] = useState<PaymentRow[]>([]);
  const [kpis, setKpis] = useState<KpiData | null>(null);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [loading, setLoading] = useState(false);

  // Filters
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [methodFilter, setMethodFilter] = useState('');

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
      const params: Record<string, string> = { 
        page: String(page), 
        limit: String(pageSize),
        sortBy: 'paidAt',
        sortDir: 'desc'
      };
      if (statusFilter) params.status = statusFilter;
      if (methodFilter) params.method = methodFilter;
      if (debouncedSearch) params.search = debouncedSearch;

      const res = await api.get<Pagination>('/payments', { params });
      setRows(res.data.data);
      setTotal(res.data.total);
    } catch {
      showToast('Failed to load payments');
    } finally {
      setLoading(false);
    }
  }, [page, pageSize, statusFilter, methodFilter, debouncedSearch, showToast]);

  useEffect(() => { fetchKpis(); }, [fetchKpis]);
  useEffect(() => { fetchPayments(); }, [fetchPayments]);

  return (
    <Layout>
      <div className="space-y-6">

        {/* ── KPI Cards ── */}
        <div className="grid grid-cols-4 gap-4">
          <KpiCard
            label="Total Collected"
            value={kpis ? fmt(kpis.totalCollected) : '—'}
            color="#10b981"
            icon={<DollarSign size={24} />}
          />
          <KpiCard
            label="Pending Balance"
            value={kpis ? fmt(kpis.pendingBalance) : '—'}
            color="#f59e0b"
            icon={<AlertCircle size={24} />}
          />
          <KpiCard
            label="Total Records"
            value={kpis?.totalRecords ?? '—'}
            color="#6366f1"
            icon={<Hash size={24} />}
          />
          <KpiCard
            label="Average Payment"
            value={kpis ? fmt(kpis.avgPayment) : '—'}
            color="#8b5cf6"
            icon={<TrendingUp size={24} />}
          />
        </div>

        {/* ── Page Header ── */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-xl font-bold text-slate-900">Payment Records</h1>
            <p className="text-sm text-slate-400 mt-0.5">View and search all payment transactions</p>
          </div>
        </div>

        {/* ── Main Table ── */}
        <div className="bg-white rounded-xl shadow-sm border border-slate-100 overflow-hidden">
          {/* Custom Filter Row */}
          <div className="flex flex-wrap gap-3 px-4 py-3 border-b border-slate-100 bg-slate-50/30">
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
                className="px-3 py-2 rounded-lg text-sm text-slate-500 border border-slate-200 hover:bg-slate-50 transition-colors"
              >
                Clear Filters
              </button>
            )}
          </div>

          <DataTable<PaymentRow>
            columns={[
              {
                key: 'invoiceNumber',
                header: 'Invoice No',
                render: (row) => (
                  <span className="font-mono font-semibold text-slate-700">
                    {row.invoice.invoiceNumber ?? <span className="text-slate-400 italic">DRAFT</span>}
                  </span>
                )
              },
              {
                key: 'buyerName',
                header: 'Customer',
                render: (row) => (
                  <span className="font-medium text-slate-800">
                    {row.invoice.buyer?.name ?? <span className="text-slate-400">Walk-in</span>}
                  </span>
                )
              },
              {
                key: 'status',
                header: 'Status',
                render: (row) => <Badge label={row.invoice.status} variant={statusVariant[row.invoice.status] ?? 'gray'} />
              },
              {
                key: 'paidAt',
                header: 'Payment Date',
                render: (row) => (
                  <div className="flex flex-col">
                    <span className="text-slate-500 whitespace-nowrap">{fmtDate(row.paidAt)}</span>
                    <span className="text-slate-400 text-xs">{fmtTime(row.paidAt)}</span>
                  </div>
                )
              },
              {
                key: 'amount',
                header: 'Paid Amount',
                render: (row) => <span className="font-semibold text-emerald-600">{fmtFull(row.amount)}</span>
              },
              {
                key: 'balance',
                header: 'Balance',
                render: (row) => (
                  <span className={`font-semibold ${row.invoice.balanceAmount > 0 ? 'text-red-500' : 'text-emerald-600'}`}>
                    {fmtFull(row.invoice.balanceAmount)}
                  </span>
                )
              },
              {
                key: 'method',
                header: 'Method',
                render: (row) => (
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-slate-100 text-slate-600 ring-1 ring-inset ring-slate-200">
                    <CreditCard size={12} />
                    {methodLabel(row.method)}
                  </span>
                )
              },
              {
                key: 'reference',
                header: 'Reference',
                render: (row) => (
                  <span className="text-slate-500 truncate max-w-[150px] inline-block">
                    {row.reference || <span className="text-slate-300">—</span>}
                  </span>
                )
              }
            ]}
            data={rows}
            total={total}
            page={page}
            pageSize={pageSize}
            onPageChange={setPage}
            onPageSizeChange={(s) => { setPageSize(s); setPage(1); }}
            onSearchChange={handleSearchChange}
          />
        </div>
      </div>
    </Layout>
  );
};

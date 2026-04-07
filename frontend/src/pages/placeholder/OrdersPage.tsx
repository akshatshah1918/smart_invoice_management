import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { Layout } from '../../components/layout/Layout';
import { DataTable } from '../../components/ui/DataTable';
import { KpiCard } from '../../components/ui/KpiCard';
import { Badge } from '../../components/ui/Badge';
import { api } from '../../lib/api';
import { useToast } from '../../components/ui/ToastContext';
import {
  FileText,
  DollarSign,
  Clock,
  CheckCircle2,
  PencilLine,
  Eye,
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

const customBadgeVariant = (status: InvoiceStatus) => {
  switch(status) {
    case 'PAID': return 'green';
    case 'PARTIAL': return 'purple';
    case 'UNPAID': return 'red';
    case 'DRAFT': return 'gray';
    default: return 'gray';
  }
};

// ─── Main Component ─────────────────────────────────────────────────────────

export const OrdersPage: React.FC = () => {
  const { showToast } = useToast();
  const navigate = useNavigate();

  // State
  const [rows, setRows] = useState<OrderRow[]>([]);
  const [kpis, setKpis] = useState<OrdersKpiData | null>(null);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [loading, setLoading] = useState(false);

  // Filters
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');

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

  // Fetch Orders
  const fetchOrders = useCallback(async () => {
    setLoading(true);
    try {
      const params: Record<string, string> = { 
        page: String(page), 
        limit: String(pageSize),
        sortBy: 'createdAt',
        sortDir: 'desc'
      };
      if (debouncedSearch) params.search = debouncedSearch;

      const res = await api.get<Pagination>('/invoices', { params });
      setRows(res.data.data);
      setTotal(res.data.total);
    } catch {
      showToast('Failed to load orders');
    } finally {
      setLoading(false);
    }
  }, [page, pageSize, debouncedSearch, showToast]);

  useEffect(() => { fetchKpis(); }, [fetchKpis]);
  useEffect(() => { fetchOrders(); }, [fetchOrders]);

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

  return (
    <Layout>
      <div className="space-y-6">

        {/* ── KPI Cards ── */}
        <div className="grid grid-cols-4 gap-4">
          <KpiCard
            label="Total Orders"
            value={kpis?.totalOrders ?? '—'}
            color="#3b82f6"
            icon={<FileText size={24} />}
          />
          <KpiCard
            label="Total Amount"
            value={kpis ? fmtFull(kpis.totalAmount) : '—'}
            color="#10b981"
            icon={<DollarSign size={24} />}
          />
          <KpiCard
            label="Processing"
            value={kpis?.processingCount ?? '—'}
            color="#f59e0b"
            icon={<Clock size={24} />}
          />
          <KpiCard
            label="Completed"
            value={kpis?.completedCount ?? '—'}
            color="#8b5cf6"
            icon={<CheckCircle2 size={24} />}
          />
        </div>

        {/* ── Page Header ── */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-xl font-bold text-slate-900">Orders</h1>
            <p className="text-sm text-slate-400 mt-0.5">Manage and track all generated orders tracking invoices.</p>
          </div>
        </div>

        {/* ── Main Table ── */}
        <DataTable<OrderRow>
          columns={[
            {
              key: 'invoiceNumber',
              header: 'Order / Invoice No',
              render: (row) => (
                <span className="font-mono font-semibold text-slate-700">
                  {row.invoiceNumber ?? <span className="text-slate-400 italic">DRAFT</span>}
                </span>
              )
            },
            {
              key: 'invoiceDate',
              header: 'Date',
              render: (row) => <span className="text-slate-500 whitespace-nowrap">{fmtDate(row.invoiceDate)}</span>
            },
            {
              key: 'buyerName',
              header: 'Buyer',
              render: (row) => (
                <span className="font-medium text-slate-800">
                  {row.buyer?.name ?? <span className="text-slate-400">Walk-in</span>}
                </span>
              )
            },
            {
              key: 'status',
              header: 'Status',
              render: (row) => <Badge label={row.status} variant={customBadgeVariant(row.status)} />
            },
            {
              key: 'totalAmount',
              header: 'Total',
              render: (row) => <span className="font-semibold text-emerald-600">{fmtFull(row.totalAmount)}</span>
            },
          ]}
          data={rows}
          total={total}
          page={page}
          pageSize={pageSize}
          onPageChange={setPage}
          onPageSizeChange={(s) => { setPageSize(s); setPage(1); }}
          onSearchChange={handleSearchChange}
          actions={(row) => (
            <div className="flex items-center justify-center gap-2">
              {row.status === 'DRAFT' ? (
                <button 
                  onClick={() => handleEdit(row.id)} 
                  title="Edit Draft" 
                  className="p-1.5 text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                >
                  <PencilLine size={16} />
                </button>
              ) : (
                <button 
                  onClick={() => handleViewPdf(row.id)} 
                  title="View PDF" 
                  className="p-1.5 text-slate-400 hover:text-emerald-600 hover:bg-emerald-50 rounded-lg transition-colors"
                >
                  <Eye size={16} />
                </button>
              )}
            </div>
          )}
        />
      </div>
    </Layout>
  );
};

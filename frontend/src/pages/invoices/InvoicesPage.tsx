import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { Layout } from '../../components/layout/Layout';
import { KpiCard } from '../../components/ui/KpiCard';
import { Badge } from '../../components/ui/Badge';
import { Modal } from '../../components/ui/Modal';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { api } from '../../lib/api';
import { useToast } from '../../components/ui/ToastContext';
import {
  FileText,
  DollarSign,
  TrendingUp,
  AlertCircle,
  Plus,
  Search,
  Eye,
  Edit2,
  Mail,
  CreditCard,
  ChevronLeft,
  ChevronRight,
  Printer,
  Trash2,
  CheckCircle,
} from 'lucide-react';

// ─── Types ─────────────────────────────────────────────────────────────────

type InvoiceStatus = 'DRAFT' | 'UNPAID' | 'PARTIAL' | 'PAID';
type PaymentType = 'CASH' | 'CARD' | 'UPI' | 'BANK_TRANSFER' | 'CHEQUE' | 'CREDIT';
type PaymentMethod = 'CASH' | 'CARD' | 'UPI' | 'BANK_TRANSFER' | 'CHEQUE';

type InvoiceRow = {
  id: number;
  invoiceNumber: string | null;
  referenceNumber: string | null;
  invoiceDate: string;
  dueDate: string | null;
  status: InvoiceStatus;
  paymentType: PaymentType;
  totalAmount: number;
  paidAmount: number;
  balanceAmount: number;
  buyer: { id: number; name: string; email: string } | null;
  _count: { items: number };
};

type KpiData = {
  totalInvoices: number;
  totalSales: number;
  receivedAmount: number;
  pendingBalance: number;
};

type Pagination = {
  data: InvoiceRow[];
  total: number;
  page: number;
  totalPages: number;
};

// ─── Helpers ────────────────────────────────────────────────────────────────

const fmt = (n: number) =>
  new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(n);

const fmtDate = (s: string | null) => {
  if (!s) return '—';
  return new Date(s).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
};

const statusVariant: Record<InvoiceStatus, 'gray' | 'red' | 'purple' | 'green'> = {
  DRAFT: 'gray',
  UNPAID: 'red',
  PARTIAL: 'purple',
  PAID: 'green',
};

const STATUS_TABS: { label: string; value: InvoiceStatus | 'ALL' }[] = [
  { label: 'All', value: 'ALL' },
  { label: 'Draft', value: 'DRAFT' },
  { label: 'Unpaid', value: 'UNPAID' },
  { label: 'Partial', value: 'PARTIAL' },
  { label: 'Paid', value: 'PAID' },
];

const PAYMENT_TYPES: { label: string; value: string }[] = [
  { label: 'All Types', value: '' },
  { label: 'Cash', value: 'CASH' },
  { label: 'Card', value: 'CARD' },
  { label: 'UPI', value: 'UPI' },
  { label: 'Bank Transfer', value: 'BANK_TRANSFER' },
  { label: 'Cheque', value: 'CHEQUE' },
  { label: 'Credit', value: 'CREDIT' },
];

const PAYMENT_METHODS: PaymentMethod[] = ['CASH', 'CARD', 'UPI', 'BANK_TRANSFER', 'CHEQUE'];

// ─── Payment Modal ──────────────────────────────────────────────────────────

const PaymentModal: React.FC<{
  open: boolean;
  invoice: InvoiceRow | null;
  onClose: () => void;
  onSuccess: () => void;
}> = ({ open, invoice, onClose, onSuccess }) => {
  const [amount, setAmount] = useState('');
  const [method, setMethod] = useState<PaymentMethod>('CASH');
  const [reference, setReference] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const { showToast } = useToast();

  useEffect(() => {
    if (open && invoice) {
      setAmount(invoice.balanceAmount.toFixed(2));
      setMethod('CASH');
      setReference('');
      setError('');
    }
  }, [open, invoice]);

  const handleSubmit = async () => {
    if (!invoice) return;
    const amt = parseFloat(amount);
    if (isNaN(amt) || amt <= 0) { setError('Enter a valid amount'); return; }
    if (amt > invoice.balanceAmount + 0.01) { setError(`Amount exceeds balance (₹${invoice.balanceAmount.toFixed(2)})`); return; }
    setLoading(true);
    try {
      await api.post(`/invoices/${invoice.id}/payments`, { amount: amt, method, reference: reference || undefined });
      showToast('Payment recorded successfully');
      onSuccess();
      onClose();
    } catch (e: any) {
      setError(e.response?.data?.message ?? 'Failed to record payment');
    } finally {
      setLoading(false);
    }
  };

  if (!invoice) return null;

  return (
    <Modal
      open={open}
      title="💳 Record Payment"
      subtitle={`Invoice ${invoice.invoiceNumber ?? 'DRAFT'} — Balance: ${fmt(invoice.balanceAmount)}`}
      headerClassName="rounded-t-xl bg-gradient-to-r from-violet-600 to-indigo-600"
      size="sm"
      onClose={onClose}
    >
      <div className="space-y-4">
        <div className="space-y-1">
          <label className="block text-xs font-medium text-slate-600">Amount <span className="text-red-500">*</span></label>
          <input
            type="number"
            value={amount}
            onChange={e => setAmount(e.target.value)}
            className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-primary-100"
            placeholder="0.00"
            min="0.01"
            step="0.01"
          />
        </div>
        <div className="space-y-1">
          <label className="block text-xs font-medium text-slate-600">Payment Method <span className="text-red-500">*</span></label>
          <select
            value={method}
            onChange={e => setMethod(e.target.value as PaymentMethod)}
            className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-primary-100 bg-white"
          >
            {PAYMENT_METHODS.map(m => (
              <option key={m} value={m}>{m.replace('_', ' ')}</option>
            ))}
          </select>
        </div>
        <div className="space-y-1">
          <label className="block text-xs font-medium text-slate-600">Reference / Transaction ID</label>
          <input
            type="text"
            value={reference}
            onChange={e => setReference(e.target.value)}
            className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-primary-100"
            placeholder="Optional"
          />
        </div>
        {error && <p className="text-xs text-red-500">{error}</p>}
        <div className="flex gap-3 pt-2 border-t border-slate-100">
          <button onClick={onClose} className="flex-1 px-4 py-2 rounded-lg text-sm border border-slate-200 text-slate-700 hover:bg-slate-50 transition-colors">
            Cancel
          </button>
          <button
            onClick={handleSubmit}
            disabled={loading}
            className="flex-1 px-4 py-2 rounded-lg text-sm font-medium bg-violet-600 text-white hover:bg-violet-500 disabled:opacity-50 transition-colors"
          >
            {loading ? 'Saving...' : 'Record Payment'}
          </button>
        </div>
      </div>
    </Modal>
  );
};

// ─── Email Modal ─────────────────────────────────────────────────────────────

const EmailModal: React.FC<{
  open: boolean;
  invoice: InvoiceRow | null;
  onClose: () => void;
}> = ({ open, invoice, onClose }) => {
  const [to, setTo] = useState('');
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');
  const [loading, setLoading] = useState(false);
  const { showToast } = useToast();

  useEffect(() => {
    if (open && invoice) {
      setTo(invoice.buyer?.email ?? '');
      setSubject(`Invoice ${invoice.invoiceNumber ?? 'DRAFT'} from Smart ERP`);
      setBody(`Dear {{buyerName}},\n\nPlease find attached invoice {{invoiceNumber}} for ₹{{invoiceTotal}}.\n\nDue Date: {{dueDate}}\n\nThank you for your business.\n\nRegards,\nSmart ERP`);
    }
  }, [open, invoice]);

  const handleSend = async () => {
    if (!invoice) return;
    setLoading(true);
    try {
      await api.post(`/invoices/${invoice.id}/email`, { to, subject, body });
      showToast('Email sent successfully');
      onClose();
    } catch {
      showToast('Failed to send email — check SMTP config');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal open={open} title="✉️ Send Invoice Email" headerClassName="rounded-t-xl bg-gradient-to-r from-sky-600 to-blue-600" size="sm" onClose={onClose}>
      <div className="space-y-4">
        <div className="space-y-1">
          <label className="block text-xs font-medium text-slate-600">To</label>
          <input value={to} onChange={e => setTo(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-primary-100" placeholder="customer@email.com" />
        </div>
        <div className="space-y-1">
          <label className="block text-xs font-medium text-slate-600">Subject</label>
          <input value={subject} onChange={e => setSubject(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-primary-100" />
        </div>
        <div className="space-y-1">
          <label className="block text-xs font-medium text-slate-600">Message</label>
          <textarea value={body} onChange={e => setBody(e.target.value)} rows={6} className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-primary-100 resize-none" />
          <p className="text-xs text-slate-400">Placeholders: {'{{buyerName}}'}, {'{{invoiceNumber}}'}, {'{{invoiceTotal}}'}, {'{{dueDate}}'}</p>
        </div>
        <div className="flex gap-3 pt-2 border-t border-slate-100">
          <button onClick={onClose} className="flex-1 px-4 py-2 rounded-lg text-sm border border-slate-200 text-slate-700 hover:bg-slate-50 transition-colors">Cancel</button>
          <button onClick={handleSend} disabled={loading} className="flex-1 px-4 py-2 rounded-lg text-sm font-medium bg-sky-600 text-white hover:bg-sky-500 disabled:opacity-50 transition-colors">
            {loading ? 'Sending...' : 'Send Email'}
          </button>
        </div>
      </div>
    </Modal>
  );
};

// ─── Skeleton Row ─────────────────────────────────────────────────────────────

const SkeletonRow: React.FC = () => (
  <tr className="border-t border-slate-100">
    {Array.from({ length: 9 }).map((_, i) => (
      <td key={i} className="px-4 py-3">
        <div className="h-3 bg-slate-100 rounded animate-pulse" style={{ width: `${40 + (i % 3) * 20}%` }} />
      </td>
    ))}
  </tr>
);

// ─── Main Component ─────────────────────────────────────────────────────────

export const InvoicesPage: React.FC = () => {
  const navigate = useNavigate();
  const { showToast } = useToast();

  // State
  const [rows, setRows] = useState<InvoiceRow[]>([]);
  const [kpis, setKpis] = useState<KpiData | null>(null);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [pageSize] = useState(10);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(false);

  // Filters
  const [activeTab, setActiveTab] = useState<InvoiceStatus | 'ALL'>('ALL');
  const [paymentType, setPaymentType] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');

  // Modals
  const [paymentModal, setPaymentModal] = useState<InvoiceRow | null>(null);
  const [emailModal, setEmailModal] = useState<InvoiceRow | null>(null);
  const [confirmConfig, setConfirmConfig] = useState<{ title: string; description: string; action: () => void } | null>(null);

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
      const res = await api.get<KpiData>('/invoices/kpis');
      setKpis(res.data);
    } catch { /* silent */ }
  }, []);

  // Fetch invoices
  const fetchInvoices = useCallback(async () => {
    setLoading(true);
    try {
      const params: Record<string, string> = { page: String(page), limit: String(pageSize) };
      if (activeTab !== 'ALL') params.status = activeTab;
      if (paymentType) params.paymentType = paymentType;
      if (dateFrom) params.dateFrom = dateFrom;
      if (dateTo) params.dateTo = dateTo;
      if (debouncedSearch) params.search = debouncedSearch;

      const res = await api.get<Pagination>('/invoices', { params });
      setRows(res.data.data);
      setTotal(res.data.total);
      setTotalPages(res.data.totalPages);
    } finally {
      setLoading(false);
    }
  }, [page, pageSize, activeTab, paymentType, dateFrom, dateTo, debouncedSearch]);

  useEffect(() => { fetchKpis(); }, [fetchKpis]);
  useEffect(() => { fetchInvoices(); }, [fetchInvoices]);

  const handleDelete = async (inv: InvoiceRow) => {
    setConfirmConfig({
      title: 'Delete Invoice',
      description: 'Are you sure you want to delete this item? This action cannot be undone.',
      action: async () => {
        try {
          await api.delete(`/invoices/${inv.id}`);
          showToast('Invoice deleted');
          fetchInvoices();
          fetchKpis();
        } catch { showToast('Failed to delete invoice'); }
      }
    });
  };

  const handleViewPdf = async (inv: InvoiceRow) => {
    try {
      const res = await api.get(`/invoices/${inv.id}/pdf`, { responseType: 'blob' });
      const blob = new Blob([res.data], { type: 'application/pdf' });
      const url = URL.createObjectURL(blob);
      window.open(url, '_blank');
    } catch {
      showToast('Failed to generate PDF');
    }
  };

  const handleMarkPaid = async (inv: InvoiceRow) => {
    setConfirmConfig({
      title: 'Mark as Fully Paid',
      description: 'Are you sure you want to mark this invoice as fully paid?',
      action: async () => {
        try {
          await api.post(`/invoices/${inv.id}/mark-paid`);
          showToast('Invoice marked as fully paid');
          fetchInvoices();
          fetchKpis();
        } catch (e: any) {
          showToast(e.response?.data?.message ?? 'Failed to mark as paid');
        }
      }
    });
  };

  return (
    <Layout>
      <div className="space-y-6">

        {/* ── KPI Cards ── */}
        <div className="grid grid-cols-4 gap-4">
          <KpiCard
            label="Total Invoices"
            value={kpis?.totalInvoices ?? '—'}
            gradient="linear-gradient(135deg,#6366f1,#4f46e5)"
            icon={<FileText size={20} />}
          />
          <KpiCard
            label="Total Sales"
            value={kpis ? fmt(kpis.totalSales) : '—'}
            gradient="linear-gradient(135deg,#8b5cf6,#7c3aed)"
            icon={<TrendingUp size={20} />}
          />
          <KpiCard
            label="Received"
            value={kpis ? fmt(kpis.receivedAmount) : '—'}
            gradient="linear-gradient(135deg,#10b981,#059669)"
            icon={<DollarSign size={20} />}
          />
          <KpiCard
            label="Pending Balance"
            value={kpis ? fmt(kpis.pendingBalance) : '—'}
            gradient="linear-gradient(135deg,#f59e0b,#d97706)"
            icon={<AlertCircle size={20} />}
          />
        </div>

        {/* ── Page Header ── */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-xl font-bold text-slate-900">Invoices</h1>
            <p className="text-xs text-slate-400 mt-0.5">Manage and track all your invoices</p>
          </div>
          <button
            onClick={() => navigate('/invoices/new')}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium bg-indigo-600 text-white hover:bg-indigo-500 transition-colors shadow-sm"
          >
            <Plus size={15} />
            New Invoice
          </button>
        </div>

        {/* ── Main Card ── */}
        <div className="bg-white rounded-xl shadow-sm border border-slate-100">

          {/* Status Tabs */}
          <div className="flex items-center gap-1 px-4 pt-4 border-b border-slate-100 overflow-x-auto">
            {STATUS_TABS.map(tab => (
              <button
                key={tab.value}
                onClick={() => { setActiveTab(tab.value); setPage(1); }}
                className={`px-4 py-2 text-xs font-semibold rounded-t-lg whitespace-nowrap transition-colors ${
                  activeTab === tab.value
                    ? 'bg-indigo-50 text-indigo-600 border-b-2 border-indigo-600'
                    : 'text-slate-500 hover:text-slate-700 hover:bg-slate-50'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* Filter Row */}
          <div className="flex flex-wrap gap-3 px-4 py-3 border-b border-slate-100">
            <div className="relative flex-1 min-w-[200px]">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                value={search}
                onChange={e => handleSearchChange(e.target.value)}
                placeholder="Search invoice # or customer…"
                className="w-full pl-8 pr-3 py-2 rounded-lg border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-100 focus:border-indigo-400"
              />
            </div>
            <select
              value={paymentType}
              onChange={e => { setPaymentType(e.target.value); setPage(1); }}
              className="px-3 py-2 rounded-lg border border-slate-200 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-indigo-100 text-slate-600"
            >
              {PAYMENT_TYPES.map(pt => <option key={pt.value} value={pt.value}>{pt.label}</option>)}
            </select>
            <input
              type="date"
              value={dateFrom}
              onChange={e => { setDateFrom(e.target.value); setPage(1); }}
              className="px-3 py-2 rounded-lg border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-100 text-slate-600"
            />
            <span className="flex items-center text-slate-400 text-xs">to</span>
            <input
              type="date"
              value={dateTo}
              onChange={e => { setDateTo(e.target.value); setPage(1); }}
              className="px-3 py-2 rounded-lg border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-100 text-slate-600"
            />
            {(paymentType || dateFrom || dateTo || search) && (
              <button
                onClick={() => { setPaymentType(''); setDateFrom(''); setDateTo(''); setSearch(''); setDebouncedSearch(''); setPage(1); }}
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
                  {['Date', 'Invoice #', 'Customer', 'Items', 'Payment Type', 'Amount', 'Balance', 'Status', 'Actions'].map(h => (
                    <th key={h} className={`px-4 py-2.5 text-xs font-semibold text-blue-600 uppercase tracking-wide ${h === 'Actions' ? 'text-right' : 'text-left'}`}>
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {loading
                  ? Array.from({ length: 5 }).map((_, i) => <SkeletonRow key={i} />)
                  : rows.map(row => (
                    <tr key={row.id} className="border-t border-slate-100 hover:bg-slate-50/60 transition-colors">
                      <td className="px-4 py-3 text-slate-500 text-xs whitespace-nowrap">{fmtDate(row.invoiceDate)}</td>
                      <td className="px-4 py-3">
                        <span className="font-mono text-xs font-semibold text-slate-700">
                          {row.invoiceNumber ?? <span className="text-slate-400 italic">DRAFT</span>}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-medium text-slate-800 text-xs">{row.buyer?.name ?? <span className="text-slate-400">Walk-in</span>}</div>
                        {row.buyer?.email && <div className="text-slate-400 text-xs">{row.buyer.email}</div>}
                      </td>
                      <td className="px-4 py-3 text-slate-500 text-xs">{row._count.items}</td>
                      <td className="px-4 py-3 text-xs text-slate-500">{row.paymentType.replace('_', ' ')}</td>
                      <td className="px-4 py-3 font-semibold text-slate-800 text-xs whitespace-nowrap">{fmt(row.totalAmount)}</td>
                      <td className={`px-4 py-3 text-xs font-semibold whitespace-nowrap ${row.balanceAmount > 0 ? 'text-red-600' : 'text-emerald-600'}`}>
                        {fmt(row.balanceAmount)}
                      </td>
                      <td className="px-4 py-3">
                        <Badge label={row.status} variant={statusVariant[row.status]} />
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            onClick={() => navigate(`/invoices/${row.id}/edit`)}
                            title="Edit"
                            className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-700 transition-colors"
                          >
                            <Edit2 size={13} />
                          </button>
                          <button
                            onClick={() => handleViewPdf(row)}
                            title="View PDF"
                            className="p-1.5 rounded-lg text-slate-500 hover:bg-blue-50 hover:text-blue-600 transition-colors"
                          >
                            <Eye size={13} />
                          </button>
                          <button
                            onClick={() => setEmailModal(row)}
                            title="Send Email"
                            className="p-1.5 rounded-lg text-slate-500 hover:bg-sky-50 hover:text-sky-600 transition-colors"
                          >
                            <Mail size={13} />
                          </button>
                          {row.status !== 'PAID' && row.balanceAmount > 0 && (
                            <button
                              onClick={() => setPaymentModal(row)}
                              title="Add Payment"
                              className="p-1.5 rounded-lg text-slate-500 hover:bg-violet-50 hover:text-violet-600 transition-colors"
                            >
                              <CreditCard size={13} />
                            </button>
                          )}
                          {row.status !== 'PAID' && row.balanceAmount > 0 && (
                            <button
                              onClick={() => handleMarkPaid(row)}
                              title="Mark as Fully Paid"
                              className="p-1.5 rounded-lg text-slate-500 hover:bg-emerald-50 hover:text-emerald-600 transition-colors"
                            >
                              <CheckCircle size={13} />
                            </button>
                          )}
                          <button
                            onClick={() => handleDelete(row)}
                            title="Delete"
                            className="p-1.5 rounded-lg text-slate-500 hover:bg-red-50 hover:text-red-600 transition-colors"
                          >
                            <Trash2 size={13} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                {!loading && rows.length === 0 && (
                  <tr>
                    <td colSpan={9} className="px-4 py-12 text-center">
                      <div className="flex flex-col items-center gap-3">
                        <FileText size={32} className="text-slate-300" />
                        <p className="text-slate-400 text-sm">No invoices found</p>
                        <button
                          onClick={() => navigate('/invoices/new')}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-indigo-600 text-white hover:bg-indigo-500 transition-colors"
                        >
                          <Plus size={12} /> Create First Invoice
                        </button>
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

      {/* Modals */}
      <PaymentModal
        open={!!paymentModal}
        invoice={paymentModal}
        onClose={() => setPaymentModal(null)}
        onSuccess={() => { fetchInvoices(); fetchKpis(); }}
      />
      <EmailModal
        open={!!emailModal}
        invoice={emailModal}
        onClose={() => setEmailModal(null)}
      />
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

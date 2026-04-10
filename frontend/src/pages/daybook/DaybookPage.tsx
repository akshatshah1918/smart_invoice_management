import React, { useEffect, useState, useCallback } from 'react';
import { Layout } from '../../components/layout/Layout';
import { KpiCard } from '../../components/ui/KpiCard';
import { api } from '../../lib/api';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  BookOpen,
  ArrowLeft,
  IndianRupee,
  FileText,
  Wallet,
  AlertTriangle,
  Clock,
  ArrowUpRight,
  ArrowDownLeft,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  RefreshCw,
  Receipt,
  CreditCard,
  User,
} from 'lucide-react';

/* ─── Types ─────────────────────────────────────────────── */

type DaybookSummary = {
  totalSales: number;
  totalInvoices: number;
  totalPayments: number;
  outstandingAmount: number;
};

type TimelineEvent = {
  type: 'INVOICE' | 'PAYMENT';
  amount: number;
  time: string;
  reference: string;
  status: string;
  buyerName: string;
  invoiceId?: number;
};

type InvoiceRow = {
  id: number;
  invoiceNumber: string;
  buyerName: string;
  totalAmount: number;
  paidAmount: number;
  balanceAmount: number;
  status: string;
  createdAt: string;
};

type PaymentRow = {
  id: number;
  invoiceNumber: string;
  buyerName: string;
  amount: number;
  method: string;
  reference: string;
  paidAt: string;
};

type DaybookData = {
  date: string;
  summary: DaybookSummary;
  timeline: TimelineEvent[];
  invoices: InvoiceRow[];
  payments: PaymentRow[];
};

/* ─── Helpers ────────────────────────────────────────────── */

const formatINR = (value: number) =>
  new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(value);

const formatTime = (iso: string) => {
  const d = new Date(iso);
  return d.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true });
};

const formatDateDisplay = (dateStr: string) => {
  const d = new Date(dateStr + 'T00:00:00');
  return d.toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
};

const isToday = (dateStr: string) => {
  const today = new Date();
  const d = new Date(dateStr + 'T00:00:00');
  return (
    d.getDate() === today.getDate() &&
    d.getMonth() === today.getMonth() &&
    d.getFullYear() === today.getFullYear()
  );
};

const toInputDate = (date: Date) => date.toISOString().split('T')[0];

const statusConfig: Record<string, { bg: string; text: string; dot: string; label: string }> = {
  PAID: { bg: 'bg-emerald-50', text: 'text-emerald-700', dot: 'bg-emerald-500', label: 'Paid' },
  UNPAID: { bg: 'bg-rose-50', text: 'text-rose-700', dot: 'bg-rose-500', label: 'Unpaid' },
  PARTIAL: { bg: 'bg-amber-50', text: 'text-amber-700', dot: 'bg-amber-500', label: 'Partial' },
};

const StatusBadge: React.FC<{ status: string }> = ({ status }) => {
  const cfg = statusConfig[status] || statusConfig.UNPAID;
  return (
    <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider ${cfg.bg} ${cfg.text}`}>
      <span className={`w-1.5 h-1.5 rounded-full ${cfg.dot}`} />
      {cfg.label}
    </span>
  );
};

/* ─── Skeleton ───────────────────────────────────────────── */

const DaybookSkeleton: React.FC = () => (
  <div className="space-y-6 animate-pulse">
    <div className="h-16 bg-slate-100 rounded-2xl" />
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
      {[1, 2, 3, 4].map((i) => (
        <div key={i} className="h-[120px] bg-slate-100 rounded-2xl" />
      ))}
    </div>
    <div className="h-80 bg-slate-100 rounded-2xl" />
  </div>
);

/* ─── Main Component ─────────────────────────────────────── */

export const DaybookPage: React.FC = () => {
  const navigate = useNavigate();
  const [data, setData] = useState<DaybookData | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [selectedDate, setSelectedDate] = useState(toInputDate(new Date()));
  const [activeTab, setActiveTab] = useState<'timeline' | 'invoices' | 'payments'>('timeline');

  const fetchDaybook = useCallback(
    async (silent = false) => {
      if (!silent) setLoading(true);
      else setRefreshing(true);
      try {
        const res = await api.get<DaybookData>('/dashboard/daybook', { params: { date: selectedDate } });
        setData(res.data);
      } catch (err) {
        console.error('Failed to fetch daybook', err);
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [selectedDate],
  );

  useEffect(() => {
    fetchDaybook();
  }, [fetchDaybook]);

  const navigateDate = (dir: -1 | 1) => {
    const d = new Date(selectedDate + 'T00:00:00');
    d.setDate(d.getDate() + dir);
    setSelectedDate(toInputDate(d));
  };

  if (loading && !data) {
    return (
      <Layout>
        <DaybookSkeleton />
      </Layout>
    );
  }

  const summary = data?.summary ?? { totalSales: 0, totalInvoices: 0, totalPayments: 0, outstandingAmount: 0 };

  return (
    <Layout>
      <div className="space-y-6 pb-12">
        {/* ── Header ── */}
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
          <div className="flex items-center gap-4">
            <button
              onClick={() => navigate('/dashboard')}
              className="p-2 rounded-xl bg-slate-100 text-slate-500 hover:bg-slate-200 hover:text-slate-700 transition-colors"
            >
              <ArrowLeft size={18} />
            </button>
            <div>
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-xl bg-gradient-to-br from-amber-500 to-orange-600 text-white shadow-lg shadow-amber-500/20">
                  <BookOpen size={20} />
                </div>
                <div>
                  <h1 className="text-lg font-bold text-slate-800">Daybook</h1>
                  <p className="text-[11px] text-slate-400 font-medium">
                    {isToday(selectedDate) ? "Today's Activity" : formatDateDisplay(selectedDate)}
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Date Navigation */}
          <div className="flex items-center gap-2">
            <button
              onClick={() => navigateDate(-1)}
              className="p-2 rounded-xl bg-slate-100 text-slate-500 hover:bg-slate-200 transition-colors"
            >
              <ChevronLeft size={16} />
            </button>
            <div className="relative">
              <CalendarDays size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
              <input
                type="date"
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
                max={toInputDate(new Date())}
                className="pl-9 pr-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-sm font-semibold text-slate-700 focus:ring-2 focus:ring-amber-500/20 focus:border-amber-400 transition-all outline-none"
              />
            </div>
            <button
              onClick={() => navigateDate(1)}
              disabled={isToday(selectedDate)}
              className="p-2 rounded-xl bg-slate-100 text-slate-500 hover:bg-slate-200 transition-colors disabled:opacity-30 disabled:cursor-not-allowed"
            >
              <ChevronRight size={16} />
            </button>
            <button
              onClick={() => setSelectedDate(toInputDate(new Date()))}
              className={`px-3 py-2 rounded-xl text-xs font-bold transition-all ${
                isToday(selectedDate)
                  ? 'bg-amber-100 text-amber-700 border border-amber-200'
                  : 'bg-slate-100 text-slate-600 hover:bg-amber-50 hover:text-amber-700 border border-slate-200'
              }`}
            >
              Today
            </button>
            <button
              onClick={() => fetchDaybook(true)}
              className={`p-2 rounded-xl bg-slate-100 text-slate-500 hover:bg-slate-200 transition-all ${refreshing ? 'animate-spin' : ''}`}
            >
              <RefreshCw size={16} />
            </button>
          </div>
        </div>

        {/* ── KPI Cards ── */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <KpiCard
            label="Total Sales"
            value={formatINR(summary.totalSales)}
            color="#8b5cf6"
            icon={<IndianRupee size={24} />}
          />
          <KpiCard
            label="Total Invoices"
            value={summary.totalInvoices}
            color="#6366f1"
            icon={<FileText size={24} />}
          />
          <KpiCard
            label="Payments Received"
            value={formatINR(summary.totalPayments)}
            color="#10b981"
            icon={<Wallet size={24} />}
          />
          <KpiCard
            label="Outstanding"
            value={formatINR(summary.outstandingAmount)}
            color={summary.outstandingAmount > 0 ? '#f59e0b' : '#10b981'}
            icon={<AlertTriangle size={24} />}
          />
        </div>

        {/* ── Tab Bar ── */}
        <div className="flex items-center gap-1 bg-white p-1.5 rounded-2xl border border-slate-200 shadow-sm w-fit">
          {([
            { key: 'timeline' as const, label: 'Timeline', icon: <Clock size={14} /> },
            { key: 'invoices' as const, label: `Invoices (${data?.invoices?.length ?? 0})`, icon: <Receipt size={14} /> },
            { key: 'payments' as const, label: `Payments (${data?.payments?.length ?? 0})`, icon: <CreditCard size={14} /> },
          ]).map((tab) => (
            <button
              key={tab.key}
              onClick={() => setActiveTab(tab.key)}
              className={`flex items-center gap-2 px-4 py-2 text-xs font-bold rounded-xl transition-all ${
                activeTab === tab.key
                  ? 'bg-gradient-to-r from-amber-500 to-orange-500 text-white shadow-md shadow-amber-500/20'
                  : 'text-slate-500 hover:text-slate-700 hover:bg-slate-50'
              }`}
            >
              {tab.icon}
              {tab.label}
            </button>
          ))}
        </div>

        {/* ── Tab Content ── */}
        <AnimatePresence mode="wait">
          {activeTab === 'timeline' && (
            <motion.div
              key="timeline"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.2 }}
            >
              <TimelineSection events={data?.timeline ?? []} />
            </motion.div>
          )}
          {activeTab === 'invoices' && (
            <motion.div
              key="invoices"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.2 }}
            >
              <InvoicesTable invoices={data?.invoices ?? []} />
            </motion.div>
          )}
          {activeTab === 'payments' && (
            <motion.div
              key="payments"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.2 }}
            >
              <PaymentsTable payments={data?.payments ?? []} />
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </Layout>
  );
};

/* ─── Timeline Section ───────────────────────────────────── */

const TimelineSection: React.FC<{ events: TimelineEvent[] }> = ({ events }) => {
  if (events.length === 0) {
    return (
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-12 text-center">
        <div className="w-16 h-16 rounded-2xl bg-slate-100 flex items-center justify-center mx-auto mb-4">
          <Clock size={28} className="text-slate-300" />
        </div>
        <h3 className="text-sm font-bold text-slate-600 mb-1">No Activity</h3>
        <p className="text-xs text-slate-400">No invoices or payments recorded for this date.</p>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
      <div className="px-6 py-4 border-b border-slate-100 bg-slate-50/50">
        <h3 className="text-sm font-bold text-slate-800 flex items-center gap-2">
          <Clock size={16} className="text-amber-500" />
          Activity Timeline
          <span className="text-[10px] font-bold px-2 py-0.5 bg-amber-100 text-amber-700 rounded-full ml-1">
            {events.length} events
          </span>
        </h3>
      </div>
      <div className="divide-y divide-slate-100">
        {events.map((ev, idx) => (
          <motion.div
            key={`${ev.type}-${ev.reference}-${idx}`}
            initial={{ opacity: 0, x: -10 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: idx * 0.03 }}
            className="flex items-center gap-4 px-6 py-4 hover:bg-slate-50/50 transition-colors group"
          >
            {/* Time */}
            <div className="w-20 shrink-0 text-right">
              <span className="text-xs font-bold text-slate-400 tabular-nums">
                {formatTime(ev.time)}
              </span>
            </div>

            {/* Icon */}
            <div
              className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 shadow-sm transition-transform group-hover:scale-110 ${
                ev.type === 'INVOICE'
                  ? 'bg-gradient-to-br from-indigo-500 to-violet-600 text-white'
                  : 'bg-gradient-to-br from-emerald-500 to-teal-600 text-white'
              }`}
            >
              {ev.type === 'INVOICE' ? <ArrowUpRight size={18} /> : <ArrowDownLeft size={18} />}
            </div>

            {/* Details */}
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2">
                <span className="text-sm font-bold text-slate-800">
                  {ev.type === 'INVOICE' ? 'Invoice Created' : 'Payment Received'}
                </span>
                <StatusBadge status={ev.status} />
              </div>
              <div className="flex items-center gap-2 mt-0.5">
                <span className="text-xs text-slate-500 font-medium">
                  {ev.reference}
                </span>
                <span className="text-slate-300">•</span>
                <span className="text-xs text-slate-400 flex items-center gap-1">
                  <User size={10} />
                  {ev.buyerName}
                </span>
              </div>
            </div>

            {/* Amount */}
            <div className="text-right shrink-0">
              <span
                className={`text-sm font-black tabular-nums ${
                  ev.type === 'PAYMENT' ? 'text-emerald-600' : 'text-slate-800'
                }`}
              >
                {ev.type === 'PAYMENT' ? '+' : ''}{formatINR(ev.amount)}
              </span>
            </div>
          </motion.div>
        ))}
      </div>
    </div>
  );
};

/* ─── Invoices Table ─────────────────────────────────────── */

const InvoicesTable: React.FC<{ invoices: InvoiceRow[] }> = ({ invoices }) => {
  if (invoices.length === 0) {
    return (
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-12 text-center">
        <div className="w-16 h-16 rounded-2xl bg-slate-100 flex items-center justify-center mx-auto mb-4">
          <Receipt size={28} className="text-slate-300" />
        </div>
        <h3 className="text-sm font-bold text-slate-600 mb-1">No Invoices</h3>
        <p className="text-xs text-slate-400">No invoices were created on this date.</p>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
      <div className="px-6 py-4 border-b border-slate-100 bg-slate-50/50">
        <h3 className="text-sm font-bold text-slate-800 flex items-center gap-2">
          <Receipt size={16} className="text-indigo-500" />
          Today's Invoices
          <span className="text-[10px] font-bold px-2 py-0.5 bg-indigo-100 text-indigo-700 rounded-full ml-1">
            {invoices.length}
          </span>
        </h3>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm whitespace-nowrap">
          <thead className="bg-slate-50/50 text-slate-400 text-[10px] uppercase font-bold tracking-widest">
            <tr>
              <th className="px-6 py-4">Invoice</th>
              <th className="px-6 py-4">Buyer</th>
              <th className="px-6 py-4 text-right">Total</th>
              <th className="px-6 py-4 text-right">Paid</th>
              <th className="px-6 py-4 text-right">Balance</th>
              <th className="px-6 py-4 text-center">Status</th>
              <th className="px-6 py-4 text-right">Time</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {invoices.map((inv) => (
              <tr key={inv.id} className="hover:bg-slate-50 transition-colors">
                <td className="px-6 py-4 font-bold text-indigo-600">{inv.invoiceNumber}</td>
                <td className="px-6 py-4 font-semibold text-slate-700">{inv.buyerName}</td>
                <td className="px-6 py-4 text-right font-bold text-slate-800">{formatINR(inv.totalAmount)}</td>
                <td className="px-6 py-4 text-right text-emerald-600 font-semibold">{formatINR(inv.paidAmount)}</td>
                <td className="px-6 py-4 text-right">
                  <span className={`font-bold ${inv.balanceAmount > 0 ? 'text-amber-500' : 'text-emerald-500'}`}>
                    {inv.balanceAmount > 0 ? formatINR(inv.balanceAmount) : 'CLEARED'}
                  </span>
                </td>
                <td className="px-6 py-4 text-center">
                  <StatusBadge status={inv.status} />
                </td>
                <td className="px-6 py-4 text-right text-xs text-slate-400 font-medium tabular-nums">
                  {formatTime(inv.createdAt)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

/* ─── Payments Table ─────────────────────────────────────── */

const PaymentsTable: React.FC<{ payments: PaymentRow[] }> = ({ payments }) => {
  if (payments.length === 0) {
    return (
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-12 text-center">
        <div className="w-16 h-16 rounded-2xl bg-slate-100 flex items-center justify-center mx-auto mb-4">
          <CreditCard size={28} className="text-slate-300" />
        </div>
        <h3 className="text-sm font-bold text-slate-600 mb-1">No Payments</h3>
        <p className="text-xs text-slate-400">No payments were received on this date.</p>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
      <div className="px-6 py-4 border-b border-slate-100 bg-slate-50/50">
        <h3 className="text-sm font-bold text-slate-800 flex items-center gap-2">
          <CreditCard size={16} className="text-emerald-500" />
          Today's Payments
          <span className="text-[10px] font-bold px-2 py-0.5 bg-emerald-100 text-emerald-700 rounded-full ml-1">
            {payments.length}
          </span>
        </h3>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm whitespace-nowrap">
          <thead className="bg-slate-50/50 text-slate-400 text-[10px] uppercase font-bold tracking-widest">
            <tr>
              <th className="px-6 py-4">Reference</th>
              <th className="px-6 py-4">Invoice</th>
              <th className="px-6 py-4">Buyer</th>
              <th className="px-6 py-4 text-center">Method</th>
              <th className="px-6 py-4 text-right">Amount</th>
              <th className="px-6 py-4 text-right">Time</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {payments.map((p) => (
              <tr key={p.id} className="hover:bg-slate-50 transition-colors">
                <td className="px-6 py-4 font-bold text-slate-700">{p.reference}</td>
                <td className="px-6 py-4 font-semibold text-indigo-600">{p.invoiceNumber}</td>
                <td className="px-6 py-4 font-semibold text-slate-700">{p.buyerName}</td>
                <td className="px-6 py-4 text-center">
                  <span className="px-2.5 py-1 rounded-full bg-slate-100 text-[10px] font-bold text-slate-600 uppercase tracking-wider">
                    {p.method}
                  </span>
                </td>
                <td className="px-6 py-4 text-right font-black text-emerald-600">
                  +{formatINR(p.amount)}
                </td>
                <td className="px-6 py-4 text-right text-xs text-slate-400 font-medium tabular-nums">
                  {formatTime(p.paidAt)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

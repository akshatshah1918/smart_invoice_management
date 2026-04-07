import React, { useEffect, useState, useCallback, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { Layout } from '../../components/layout/Layout';
import { api } from '../../lib/api';
import { KpiCard } from '../../components/ui/KpiCard';
import { AreaChartComponent } from '../../components/analytics/AreaChartComponent';
import { DonutChartComponent } from '../../components/analytics/DonutChartComponent';
import { DashboardSkeleton } from '../../components/dashboard/DashboardSkeleton';
import {
  FileText,
  IndianRupee,
  TrendingUp,
  TrendingDown,
  ShoppingCart,
  Package,
  MapPin,
  Clock,
  ArrowRight,
  Plus,
  BookOpen,
  Calendar,
  Wallet,
  AlertCircle,
} from 'lucide-react';

/* ─── Types ─────────────────────────────────────────────── */

type DashboardData = {
  kpis: {
    totalInvoices: number;
    totalSales: number;
    received: number;
    pending: number;
  };
  kpiTrends: {
    totalInvoices: number;
    totalSales: number;
    received: number;
    pending: number;
  };
  invoiceStatus: {
    paid: number;
    partial: number;
    unpaid: number;
  };
  revenueTrend: { date: string; value: number }[];
  topBuyers: {
    id: number;
    name: string;
    totalInvoices: number;
    totalSales: number;
    pending: number;
  }[];
  topProducts: {
    name: string;
    value: number;
  }[];
  todaySnapshot: {
    count: number;
    revenue: number;
  };
  entities: {
    users: number;
    suppliers: number;
    buyers: number;
    products: number;
  };
  recentProducts: {
    id: number;
    name: string;
    sku: string;
    price: number;
    stock: number;
    supplier: string;
  }[];
  distributions: {
    country: { name: string; value: number }[];
    state: { name: string; value: number }[];
    city: { name: string; value: number }[];
    area: { name: string; value: number }[];
  };
  lastUpdated: string;
};

/* ─── Helpers ────────────────────────────────────────────── */

const formatINR = (value: number) =>
  new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(value);

const TrendBadge: React.FC<{ value: number }> = ({ value }) => {
  const isPositive = value >= 0;
  return (
    <div className={`flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-lg border ${isPositive
        ? 'bg-emerald-50 text-emerald-600 border-emerald-100'
        : 'bg-rose-50 text-rose-600 border-rose-100'
      }`}>
      {isPositive ? <TrendingUp size={10} strokeWidth={3} /> : <TrendingDown size={10} strokeWidth={3} />}
      {Math.abs(value)}%
    </div>
  );
};

/* ─── Dashboard Component ────────────────────────────────── */

export const DashboardPage: React.FC = () => {
  const navigate = useNavigate();
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [range, setRange] = useState<'week' | 'month' | 'quarter' | 'year'>('month');
  const [isRefreshing, setIsRefreshing] = useState(false);
  const pollingRef = useRef<any>();

  const fetchDashboard = useCallback(async (isSilent = false) => {
    if (!isSilent) setLoading(true);
    else setIsRefreshing(true);

    try {
      const res = await api.get<DashboardData>('/dashboard/summary', { params: { range } });
      setData(res.data);
    } catch (err) {
      console.error('Failed to fetch dashboard', err);
    } finally {
      setLoading(false);
      setIsRefreshing(false);
    }
  }, [range]);

  // Handle Polling
  useEffect(() => {
    fetchDashboard();

    // Set up 5s polling
    pollingRef.current = setInterval(() => {
      fetchDashboard(true);
    }, 5000);

    return () => {
      if (pollingRef.current) clearInterval(pollingRef.current);
    };
  }, [fetchDashboard]);

  if (loading && !data) return <Layout><DashboardSkeleton /></Layout>;

  const kpiColors = {
    invoices: '#6366f1',
    sales: '#8b5cf6',
    received: '#10b981',
    pending: '#f59e0b',
  };

  const statusData = [
    { name: 'Paid', value: data?.invoiceStatus.paid || 0 },
    { name: 'Partial', value: data?.invoiceStatus.partial || 0 },
    { name: 'Unpaid', value: data?.invoiceStatus.unpaid || 0 },
  ];

  const statusColors = ['#10b981', '#f59e0b', '#ef4444'];

  return (
    <Layout>
      <div className="space-y-6 pb-12">
        {/* ── Header Filter Bar ── */}
        <div className="flex flex-col md:flex-row justify-between items-center gap-4 bg-white p-4 rounded-2xl border border-slate-200 shadow-sm transition-all duration-300">
          <div>
            <h1 className="text-xl font-bold text-slate-800">Business Overview</h1>
            <div className="flex items-center gap-2 mt-1">
              <div className={`w-2 h-2 rounded-full ${isRefreshing ? 'bg-indigo-500 animate-pulse' : 'bg-emerald-500'}`} />
              <p className="text-[10px] text-slate-400 font-medium uppercase tracking-wider">
                Live Data • Last updated: {data ? new Date(data.lastUpdated).toLocaleTimeString() : '--:--'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 bg-slate-50 p-1 rounded-xl border border-slate-200">
            {(['week', 'month', 'quarter', 'year'] as const).map((r) => (
              <button
                key={r}
                onClick={() => setRange(r)}
                className={`px-4 py-1.5 text-xs font-bold rounded-lg capitalize transition-all ${range === r
                    ? 'bg-white text-indigo-600 shadow-sm ring-1 ring-slate-200'
                    : 'text-slate-500 hover:text-slate-700'
                  }`}
              >
                {r}
              </button>
            ))}
          </div>
        </div>

        {/* ── KPI Row ── */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <KpiCard
            label="Total Invoices"
            value={data?.kpis.totalInvoices ?? 0}
            color={kpiColors.invoices}
            icon={<FileText size={24} />}
          >
            <TrendBadge value={data?.kpiTrends.totalInvoices ?? 0} />
          </KpiCard>
          <KpiCard
            label="Total Sales"
            value={formatINR(data?.kpis.totalSales ?? 0)}
            color={kpiColors.sales}
            icon={<IndianRupee size={24} />}
          >
            <TrendBadge value={data?.kpiTrends.totalSales ?? 0} />
          </KpiCard>
          <KpiCard
            label="Received"
            value={formatINR(data?.kpis.received ?? 0)}
            color={kpiColors.received}
            icon={<ShoppingCart size={24} />}
          >
            <TrendBadge value={data?.kpiTrends.received ?? 0} />
          </KpiCard>
          <KpiCard
            label="Pending Amount"
            value={formatINR(data?.kpis.pending ?? 0)}
            color={kpiColors.pending}
            icon={<Wallet size={24} />}
          >
            <TrendBadge value={data?.kpiTrends.pending ?? 0} />
          </KpiCard>
        </div>

        {/* ── Collections & Today Snapshot Row ── */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Collections Analysis */}
          <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm transition-all hover:shadow-md">
            <div className="flex items-center justify-between mb-6">
              <h3 className="text-sm font-bold text-slate-800 flex items-center gap-2">
                <Wallet size={16} className="text-indigo-500" /> Collection Efficiency
              </h3>
              <span className="text-[10px] font-bold px-2 py-1 bg-slate-100 text-slate-500 rounded-lg uppercase tracking-wider">
                {range} Aggregation
              </span>
            </div>

            <div className="grid grid-cols-3 gap-4 mb-6">
              {[
                { label: 'Target', value: data?.kpis.totalSales ?? 0, color: 'text-slate-800' },
                { label: 'Collected', value: data?.kpis.received ?? 0, color: 'text-emerald-600' },
                { label: 'Balance', value: data?.kpis.pending ?? 0, color: 'text-rose-500' },
              ].map((item) => (
                <div key={item.label} className="space-y-1">
                  <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">{item.label}</p>
                  <p className={`text-sm font-bold ${item.color}`}>{formatINR(item.value)}</p>
                </div>
              ))}
            </div>

            {/* Progress Bar */}
            <div className="relative pt-2">
              <div className="flex mb-2 items-center justify-between">
                <div>
                  <span className="text-[10px] font-bold inline-block py-1 px-2 uppercase rounded-full text-indigo-600 bg-indigo-100">
                    Progress
                  </span>
                </div>
                <div className="text-right">
                  <span className="text-xs font-bold inline-block text-indigo-600">
                    {data?.kpis.totalSales ? Math.round((data.kpis.received / data.kpis.totalSales) * 100) : 0}%
                  </span>
                </div>
              </div>
              <div className="overflow-hidden h-2 mb-4 text-xs flex rounded bg-slate-100">
                <div
                  style={{ width: `${data?.kpis.totalSales ? Math.min(100, Math.round((data.kpis.received / data.kpis.totalSales) * 100)) : 0}%` }}
                  className="shadow-none flex flex-col text-center whitespace-nowrap text-white justify-center bg-indigo-500 transition-all duration-1000"
                />
              </div>
            </div>
          </div>

          {/* Today's Snapshot */}
          <div className="bg-white p-6 rounded-2xl border-2 border-emerald-500/10 shadow-sm relative overflow-hidden group">
            <div className="absolute top-0 right-0 p-8 opacity-5 group-hover:scale-110 transition-transform duration-500">
              <Clock size={120} className="text-emerald-500" />
            </div>
            <div className="relative z-10 flex flex-col h-full justify-between">
              <div className="flex items-center justify-between text-slate-400 mb-8">
                <div className="flex items-center gap-2">
                  <div className="p-2 bg-emerald-50 rounded-lg text-emerald-500">
                    <Calendar size={18} />
                  </div>
                  <div className="flex flex-col">
                    <span className="text-[10px] font-bold uppercase tracking-widest text-slate-500">Today's Snapshot</span>
                    <span className="text-xs font-medium text-slate-400">
                      {new Date().toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })}
                    </span>
                  </div>
                </div>
                <div className="flex items-center gap-1 text-[10px] font-bold bg-emerald-50 text-emerald-600 px-2.5 py-1 rounded-full border border-emerald-100">
                  <div className="w-1.5 h-1.5 bg-emerald-500 rounded-full animate-pulse" />
                  LIVE NOW
                </div>
              </div>

              <div className="grid grid-cols-2 gap-8">
                <div className="space-y-1">
                  <p className="text-3xl font-black text-slate-800">{data?.todaySnapshot.count ?? 0}</p>
                  <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Invoices Created</p>
                </div>
                <div className="space-y-1 text-right">
                  <p className="text-3xl font-black text-emerald-500">{formatINR(data?.todaySnapshot.revenue ?? 0)}</p>
                  <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Revenue Generated</p>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* ── Main Analytics Section ── */}
        <div className="grid grid-cols-1 gap-6">
          {/* Revenue Trend Line Chart */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 transition-all hover:shadow-md">
            <div className="flex items-center justify-between mb-6">
              <h3 className="text-sm font-bold text-slate-800 flex items-center gap-2">
                <TrendingUp size={16} className="text-indigo-500" /> Revenue Trend
              </h3>
              <p className="text-xs text-slate-400 font-medium">{range.toUpperCase()} VIEW</p>
            </div>
            <AreaChartComponent
              data={data?.revenueTrend || []}
              xKey="date"
              yKey="value"
              height={300}
              valueFormatter={formatINR}
            />
          </div>
        </div>

        {/* ── Donut Charts Row ── */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {/* Invoice Status */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 flex flex-col">
            <h3 className="text-sm font-bold text-slate-800 flex items-center gap-2 mb-6">
              <AlertCircle size={16} className="text-amber-500" /> Invoice Status
            </h3>
            <div className="flex-1 min-h-[220px]">
              <DonutChartComponent data={statusData} colors={statusColors} height={220} innerRadius="65%" />
            </div>
          </div>

          {/* Top Products */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 flex flex-col">
            <h3 className="text-sm font-bold text-slate-800 flex items-center gap-2 mb-6">
              <Package size={16} className="text-emerald-500" /> Top Products
            </h3>
            <div className="flex-1 min-h-[220px]">
              <DonutChartComponent data={data?.topProducts || []} height={220} innerRadius="65%" valueFormatter={formatINR} showPercentageLegend />
            </div>
          </div>

          {/* Entities Collection */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 flex flex-col">
            <h3 className="text-sm font-bold text-slate-800 flex items-center gap-2 mb-6">
              <Plus size={16} className="text-violet-500" /> Registry Split
            </h3>
            <div className="flex-1 min-h-[220px]">
              <DonutChartComponent
                data={[
                  { name: 'Users', value: data?.entities.users || 0 },
                  { name: 'Suppliers', value: data?.entities.suppliers || 0 },
                  { name: 'Buyers', value: data?.entities.buyers || 0 },
                  { name: 'Products', value: data?.entities.products || 0 },
                ]}
                colors={['#6366f1', '#10b981', '#f59e0b', '#ec4899']}
                height={220}
                innerRadius="65%"
              />
            </div>
          </div>

          {/* Additional KPIs / Snapshot */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 flex flex-col">
            <h3 className="text-sm font-bold text-slate-800 flex items-center gap-2 mb-6">
              <TrendingUp size={16} className="text-rose-500" /> Growth Stats
            </h3>
            <div className="space-y-4 pt-2">
              {[
                { label: 'Active Buyers', value: data?.entities.buyers ?? 0, trend: '↑ 12%', color: 'text-emerald-600' },
                { label: 'Live Products', value: data?.entities.products ?? 0, trend: '↑ 5%', color: 'text-indigo-600' },
                { label: 'Active Users', value: data?.entities.users ?? 0, trend: '— 0%', color: 'text-slate-600' },
              ].map((stat) => (
                <div key={stat.label} className="flex items-center justify-between p-3 rounded-xl bg-slate-50 border border-slate-100">
                  <div>
                    <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">{stat.label}</p>
                    <p className="text-lg font-black text-slate-800">{stat.value}</p>
                  </div>
                  <span className={`text-[10px] font-bold px-2 py-0.5 rounded-lg opacity-70 ${stat.color} bg-white border border-slate-100`}>
                    {stat.trend}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* ── Geographic Distribution ── */}
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6">
          <div className="flex items-center gap-2 mb-6">
            <MapPin size={18} className="text-rose-500" />
            <h3 className="text-sm font-bold text-slate-800 uppercase tracking-wider">Geographic Distribution</h3>
          </div>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-8">
            {[
              {
                label: 'By Country',
                data: data?.distributions.country,
                colors: ['#4f46e5', '#3b82f6', '#0ea5e9', '#06b6d4', '#2dd4bf', '#a5b4fc']
              },
              {
                label: 'By State',
                data: data?.distributions.state,
                colors: ['#059669', '#10b981', '#34d399', '#6ee7b7', '#a7f3d0', '#ecfdf5']
              },
              {
                label: 'By City',
                data: data?.distributions.city,
                colors: ['#d97706', '#f59e0b', '#fbbf24', '#fcd34d', '#fef3c7', '#fffbeb']
              },
              {
                label: 'By Area',
                data: data?.distributions.area,
                colors: ['#7c3aed', '#8b5cf6', '#a78bfa', '#c4b5fd', '#dee2ff', '#f5f3ff']
              },
            ].map((dist) => (
              <div key={dist.label} className="space-y-4">
                <h4 className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">{dist.label}</h4>
                <DonutChartComponent
                  data={dist.data || []}
                  colors={dist.colors}
                  height={180}
                  innerRadius="45%"
                  valueFormatter={formatINR}
                />
              </div>
            ))}
          </div>
        </div>

        {/* ── Lower Section: Table Hub ── */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Top Buyers Table */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden flex flex-col">
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
              <h3 className="text-sm font-bold text-slate-800 flex items-center gap-2">
                <ShoppingCart size={16} className="text-indigo-500" /> Top Buyers
              </h3>
              <button onClick={() => navigate('/buyers')} className="text-xs font-bold text-indigo-600 hover:text-indigo-700 flex items-center gap-1">
                VIEW ALL <ArrowRight size={14} />
              </button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm whitespace-nowrap">
                <thead className="bg-slate-50/50 text-slate-400 text-[10px] uppercase font-bold tracking-widest">
                  <tr>
                    <th className="px-6 py-4">Buyer</th>
                    <th className="px-6 py-4 text-center">Invoices</th>
                    <th className="px-6 py-4 text-right">Revenue</th>
                    <th className="px-6 py-4 text-right">Pending</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {data?.topBuyers.map((b) => (
                    <tr key={b.id} className="hover:bg-slate-50 transition-colors group">
                      <td className="px-6 py-4">
                        <button
                          onClick={() => navigate(`/buyers/${b.id}/ledger`)}
                          className="font-semibold text-slate-700 group-hover:text-indigo-600 transition-colors"
                        >
                          {b.name}
                        </button>
                      </td>
                      <td className="px-6 py-4 text-center">
                        <span className="bg-slate-100 text-slate-600 px-2 py-0.5 rounded text-[10px] font-bold">
                          {b.totalInvoices}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-right font-bold text-slate-800">{formatINR(b.totalSales)}</td>
                      <td className="px-6 py-4 text-right">
                        <span className={`font-bold ${b.pending > 0 ? 'text-amber-500' : 'text-emerald-500'}`}>
                          {b.pending > 0 ? formatINR(b.pending) : 'CLEARED'}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Recent Products + Quick Actions */}
          <div className="space-y-6">
            {/* Recent Products */}
            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden flex flex-col">
              <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
                <h3 className="text-sm font-bold text-slate-800 flex items-center gap-2">
                  <Package size={16} className="text-emerald-500" /> Recent Products
                </h3>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm whitespace-nowrap">
                  <thead className="bg-slate-50/50 text-slate-400 text-[10px] uppercase font-bold tracking-widest">
                    <tr>
                      <th className="px-6 py-4">Product</th>
                      <th className="px-6 py-4">Price</th>
                      <th className="px-6 py-4 text-right">Stock</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {data?.recentProducts.map((p) => (
                      <tr key={p.id} className="hover:bg-slate-50 transition-colors">
                        <td className="px-6 py-4 font-semibold text-slate-700">{p.name}</td>
                        <td className="px-6 py-4 text-slate-500">{formatINR(p.price)}</td>
                        <td className="px-6 py-4 text-right">
                          <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${p.stock > 10 ? 'bg-emerald-100 text-emerald-700' : 'bg-rose-100 text-rose-700'
                            }`}>
                            {p.stock} Units
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Quick Actions */}
            <div className="grid grid-cols-2 gap-3">
              {[
                { label: 'New Invoice', to: '/invoices/create', icon: <Plus size={18} />, col: 'bg-indigo-600' },
                { label: 'Add Product', to: '/products/create', icon: <Package size={18} />, col: 'bg-emerald-600' },
                { label: 'Add Buyer', to: '/buyers/create', icon: <ShoppingCart size={18} />, col: 'bg-violet-600' },
                { label: 'Daybook', to: '/daybook', icon: <BookOpen size={18} />, col: 'bg-amber-500' },
              ].map((act) => (
                <button
                  key={act.label}
                  onClick={() => navigate(act.to)}
                  className={`${act.col} text-white p-4 rounded-2xl shadow-sm hover:shadow-lg hover:scale-[1.02] active:scale-[0.98] transition-all flex flex-col items-center justify-center gap-2`}
                >
                  <div className="bg-white/20 p-2 rounded-xl">{act.icon}</div>
                  <span className="text-[10px] font-bold uppercase tracking-widest">{act.label}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </Layout>
  );
};

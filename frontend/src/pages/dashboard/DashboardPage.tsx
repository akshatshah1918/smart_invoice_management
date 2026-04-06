import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Layout } from '../../components/layout/Layout';
import { api } from '../../lib/api';
import { KpiCard } from '../../components/ui/KpiCard';
import { AreaChartComponent } from '../../components/analytics/AreaChartComponent';
import { DonutChartComponent } from '../../components/analytics/DonutChartComponent';
import {
  Users,
  Truck,
  ShoppingCart,
  Package,
  FileText,
  CheckCircle,
  IndianRupee,
  RefreshCw,
  Wallet,
  Calendar,
  Layers,
  MapPin,
  Plus,
  BookOpen,
  TrendingUp,
  ArrowRight,
  Zap,
} from 'lucide-react';

/* ─── Types ─────────────────────────────────────────────── */
type StatsResponse = {
  totalUsers: number;
  totalSuppliers: number;
  totalBuyers: number;
  totalProducts: number;
  invoiceDraft: number;
  invoiceCompleted: number;
};

type AnalyticsData = {
  range: string;
  totalRevenue: number;
  overview: {
    totalSales: number;
    received: number;
    pending: number;
    progress: number;
    todayCount: number;
    todaySales: number;
  };
  entities: { products: number; buyers: number; suppliers: number; users: number };
  trend: { label: string; revenue: number }[];
  statusChart: { name: string; value: number }[];
  topBuyers: { id: number; name: string; amount: number; pending: number; invoices: number }[];
  topProducts: { name: string; amount: number; qty: number }[];
  entitiesChart: { name: string; value: number }[];
  location: {
    country: { name: string; value: number }[];
    state: { name: string; value: number }[];
    city: { name: string; value: number }[];
    area: { name: string; value: number }[];
  };
  recentProducts: { id: number; name: string; sku: string; price: number; stock: number }[];
};

/* ─── Helpers ────────────────────────────────────────────── */
const formatINR = (value: number): string =>
  new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(value);

const DONUT_COLORS = ['#3b82f6', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#ec4899', '#06b6d4', '#84cc16'];
const STATUS_COLORS: Record<string, string> = {
  PAID: '#10b981',
  PARTIAL: '#f59e0b',
  UNPAID: '#ef4444',
  DRAFT: '#94a3b8',
};

/* ─── Sub‑components ─────────────────────────────────────── */

/** Reusable Card wrapper */
const ChartCard: React.FC<{
  title: React.ReactNode;
  action?: React.ReactNode;
  className?: string;
  children: React.ReactNode;
}> = ({ title, action, className = '', children }) => (
  <div className={`bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden ${className}`}>
    <div className="px-5 py-4 border-b border-slate-100 bg-slate-50/40 flex items-center justify-between">
      <h3 className="text-sm font-semibold text-slate-700 flex items-center gap-2">{title}</h3>
      {action && <div>{action}</div>}
    </div>
    <div className="p-5">{children}</div>
  </div>
);

/* ─── Main Page ──────────────────────────────────────────── */
export const DashboardPage: React.FC = () => {
  const navigate = useNavigate();

  const [stats, setStats] = useState<StatsResponse | null>(null);
  const [revenue, setRevenue] = useState<number | null>(null);
  const [revenueLoading, setRevenueLoading] = useState(true);

  const [range, setRange] = useState<'week' | 'month' | 'quarter' | 'year'>('month');
  const [analytics, setAnalytics] = useState<AnalyticsData | null>(null);
  const [analyticsLoading, setAnalyticsLoading] = useState(true);

  /* ── API calls ── */
  const fetchStats = async () => {
    try {
      const res = await api.get<StatsResponse>('/dashboard/stats');
      setStats(res.data);
    } catch { /* silent */ }
  };

  const fetchRevenue = async () => {
    try {
      const res = await api.get<{ totalRevenue: number }>('/analytics/total-revenue');
      setRevenue(res.data.totalRevenue);
    } catch { setRevenue(0); }
    finally { setRevenueLoading(false); }
  };

  const fetchAnalytics = async () => {
    setAnalyticsLoading(true);
    try {
      const res = await api.get<AnalyticsData>('/dashboard/analytics', { params: { range } });
      setAnalytics(res.data);
    } catch { /* silent */ }
    finally { setAnalyticsLoading(false); }
  };

  useEffect(() => { fetchStats(); fetchRevenue(); }, []);
  useEffect(() => { fetchAnalytics(); }, [range]);

  /* ── Derived data ── */
  const topBuyersDonut = analytics?.topBuyers.map(b => ({ name: b.name, value: b.amount })) ?? [];
  const topProductsDonut = analytics?.topProducts.map(p => ({ name: p.name, value: p.amount })) ?? [];
  const statusColors = analytics?.statusChart.map(s => STATUS_COLORS[s.name] ?? '#94a3b8') ?? [];

  return (
    <Layout>
      <div className="space-y-5 pb-10">

        {/* ═══════════════════════════════════════════════════
            1. KPI CARDS — DO NOT MODIFY
        ═══════════════════════════════════════════════════ */}
        <div className="grid grid-cols-6 gap-3">
          <KpiCard label="Total Users"           value={stats?.totalUsers ?? '–'}          gradient="linear-gradient(135deg,#3b82f6,#2563eb)"  icon={<Users size={20} />} />
          <KpiCard label="Total Suppliers"       value={stats?.totalSuppliers ?? '–'}      gradient="linear-gradient(135deg,#22c55e,#16a34a)"  icon={<Truck size={20} />} />
          <KpiCard label="Total Buyers"          value={stats?.totalBuyers ?? '–'}         gradient="linear-gradient(135deg,#a855f7,#7c3aed)"  icon={<ShoppingCart size={20} />} />
          <KpiCard label="Total Products"        value={stats?.totalProducts ?? '–'}       gradient="linear-gradient(135deg,#f97316,#ea580c)"  icon={<Package size={20} />} />
          <KpiCard label="Draft Invoices"        value={stats?.invoiceDraft ?? '–'}        gradient="linear-gradient(135deg,#eab308,#ca8a04)"  icon={<FileText size={20} />} />
          <KpiCard label="Completed Invoices"    value={stats?.invoiceCompleted ?? '–'}    gradient="linear-gradient(135deg,#14b8a6,#0d9488)"  icon={<CheckCircle size={20} />} />
        </div>

        {/* ═══════════════════════════════════════════════════
            2. GLOBAL FILTER + ALL-TIME REVENUE KPI
        ═══════════════════════════════════════════════════ */}
        <div className="flex flex-col sm:flex-row justify-between items-end gap-4">
          <div className="flex bg-white rounded-xl p-1 border border-slate-200 shadow-sm h-10 w-fit">
            {(['week', 'month', 'quarter', 'year'] as const).map((r) => (
              <button
                key={r}
                onClick={() => setRange(r)}
                className={`px-4 py-1 text-xs font-semibold rounded-lg capitalize transition-all ${
                  range === r
                    ? 'bg-indigo-600 text-white shadow-sm'
                    : 'text-slate-500 hover:text-slate-700 hover:bg-slate-50'
                }`}
              >
                {r}
              </button>
            ))}
          </div>
          <div className="w-full sm:w-[300px]">
            <KpiCard
              label="Total All-Time Revenue"
              value={revenueLoading ? '–' : formatINR(revenue ?? 0)}
              gradient="linear-gradient(135deg,#7c3aed,#6d28d9,#4c1d95)"
              icon={<IndianRupee size={22} />}
            />
          </div>
        </div>

        {/* ═══════════════════════════════════════════════════
            3. QUICK ACTIONS
        ═══════════════════════════════════════════════════ */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {[
            { label: 'New Invoice',  icon: <FileText size={18}/>,    to: '/invoices/create', gradient: 'from-indigo-500 to-indigo-700' },
            { label: 'Add Product',  icon: <Package size={18}/>,     to: '/products/create', gradient: 'from-emerald-500 to-emerald-700' },
            { label: 'Add Buyer',    icon: <ShoppingCart size={18}/>, to: '/buyers/create',  gradient: 'from-violet-500 to-violet-700' },
            { label: 'Daybook',      icon: <BookOpen size={18}/>,    to: '/daybook',         gradient: 'from-amber-500 to-orange-600' },
          ].map(({ label, icon, to, gradient }) => (
            <button
              key={label}
              onClick={() => navigate(to)}
              className={`flex items-center justify-between gap-3 px-4 py-3.5 rounded-2xl bg-gradient-to-r ${gradient} text-white shadow-md hover:shadow-lg hover:scale-[1.02] active:scale-[0.98] transition-all`}
            >
              <div className="flex items-center gap-2.5">
                <span className="p-1.5 rounded-lg bg-white/20">{icon}</span>
                <span className="text-sm font-semibold">{label}</span>
              </div>
              <ArrowRight size={16} className="opacity-70" />
            </button>
          ))}
        </div>

        {analyticsLoading ? (
          <div className="flex justify-center py-24 text-slate-400">
            <RefreshCw className="animate-spin" size={28} />
          </div>
        ) : !analytics ? (
          <div className="text-center py-24 text-slate-400">Failed to load analytics data</div>
        ) : (
          <div className="space-y-5">

            {/* ═══════════════════════════════════════════════
                4. COLLECTION + TODAY SNAPSHOT
            ═══════════════════════════════════════════════ */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">

              {/* Collections */}
              <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-sm font-semibold text-slate-700 flex items-center gap-2">
                    <Wallet size={15} className="text-slate-400"/> Collections
                  </h3>
                  <div className="flex items-center gap-2">
                    <span className="text-xs bg-slate-100 text-slate-500 px-2 py-1 rounded-full font-medium capitalize">{range}</span>
                    <button
                      onClick={() => navigate('/daybook')}
                      className="flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-lg bg-indigo-600 text-white hover:bg-indigo-700 transition-colors"
                    >
                      <BookOpen size={12}/> DAYBOOK
                    </button>
                  </div>
                </div>

                {/* Stats row */}
                <div className="grid grid-cols-3 gap-3 mb-4">
                  {[
                    { label: 'Total Sales', value: analytics.overview.totalSales, color: 'text-slate-800' },
                    { label: 'Received',    value: analytics.overview.received,   color: 'text-emerald-600' },
                    { label: 'Pending',     value: analytics.overview.pending,    color: 'text-amber-500' },
                  ].map(({ label, value, color }) => (
                    <div key={label} className="bg-slate-50 rounded-xl p-3">
                      <p className="text-[10px] text-slate-400 mb-1 font-medium uppercase tracking-wide">{label}</p>
                      <p className={`text-base font-bold ${color} leading-tight`}>{formatINR(value)}</p>
                    </div>
                  ))}
                </div>

                {/* Progress Bar */}
                <div className="w-full bg-slate-100 rounded-full h-2.5 overflow-hidden">
                  <div
                    className="bg-gradient-to-r from-emerald-400 to-emerald-600 h-2.5 rounded-full transition-all duration-1000"
                    style={{ width: `${analytics.overview.progress}%` }}
                  />
                </div>
                <div className="flex justify-between mt-1.5">
                  <p className="text-[10px] text-slate-400 font-medium">{analytics.overview.progress}% Collected</p>
                  <p className="text-[10px] text-slate-500 font-semibold">Total: {formatINR(analytics.overview.totalSales)}</p>
                </div>
              </div>

              {/* Today's Snapshot */}
              <div className="bg-gradient-to-br from-blue-600 via-indigo-600 to-violet-700 p-5 rounded-2xl shadow-md text-white flex flex-col justify-between">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-semibold flex items-center gap-2 opacity-90">
                    <Calendar size={15}/> Today's Snapshot
                  </h3>
                  <button
                    onClick={() => navigate('/daybook')}
                    className="flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-lg bg-white/20 hover:bg-white/30 transition-colors"
                  >
                    <BookOpen size={12}/> View Daybook
                  </button>
                </div>
                <div className="grid grid-cols-2 gap-4 mt-4">
                  <div className="bg-white/10 rounded-xl p-4 backdrop-blur-sm">
                    <p className="text-xs opacity-75 font-medium mb-1">Invoices Today</p>
                    <p className="text-3xl font-extrabold">{analytics.overview.todayCount}</p>
                  </div>
                  <div className="bg-white/10 rounded-xl p-4 backdrop-blur-sm">
                    <p className="text-xs opacity-75 font-medium mb-1">Revenue Today</p>
                    <p className="text-2xl font-extrabold">{formatINR(analytics.overview.todaySales)}</p>
                  </div>
                </div>
              </div>
            </div>

            {/* ═══════════════════════════════════════════════
                5. REVENUE TREND — AREA CHART
            ═══════════════════════════════════════════════ */}
            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-100 bg-slate-50/40 flex items-center justify-between">
                <h3 className="text-sm font-semibold text-slate-700 flex items-center gap-2">
                  <TrendingUp size={15} className="text-indigo-500"/> Revenue Trend
                </h3>
                <div className="text-right">
                  <p className="text-[10px] text-slate-400 font-medium uppercase tracking-wide">Total Revenue</p>
                  <p className="text-lg font-bold text-slate-800">{formatINR(analytics.totalRevenue)}</p>
                </div>
              </div>
              <div className="p-5">
                {analytics.trend.length === 0 ? (
                  <div className="flex items-center justify-center h-64 text-slate-400 text-sm">
                    No revenue data for this period
                  </div>
                ) : (
                  <AreaChartComponent
                    data={analytics.trend}
                    xKey="label"
                    yKey="revenue"
                    valueFormatter={formatINR}
                    height={280}
                  />
                )}
              </div>
            </div>

            {/* ═══════════════════════════════════════════════
                6. DONUT CHARTS ROW
            ═══════════════════════════════════════════════ */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">

              {/* Invoice Status */}
              <ChartCard title={<><FileText size={14} className="text-indigo-500"/> Invoice Status</>}>
                <DonutChartComponent
                  data={analytics.statusChart}
                  colors={statusColors}
                  height={200}
                />
              </ChartCard>

              {/* Top Buyers */}
              <ChartCard title={<><ShoppingCart size={14} className="text-violet-500"/> Top Buyers</>}>
                <DonutChartComponent
                  data={topBuyersDonut}
                  height={200}
                  valueFormatter={formatINR}
                  showPercentageLegend
                />
              </ChartCard>

              {/* Top Products */}
              <ChartCard title={<><Package size={14} className="text-emerald-500"/> Top Products</>}>
                <DonutChartComponent
                  data={topProductsDonut}
                  height={200}
                  valueFormatter={formatINR}
                  showPercentageLegend
                />
              </ChartCard>

              {/* Entities */}
              <ChartCard title={<><Layers size={14} className="text-amber-500"/> Entities</>}>
                <DonutChartComponent
                  data={analytics.entitiesChart}
                  height={200}
                  innerRadius="50%"
                />
              </ChartCard>
            </div>

            {/* ═══════════════════════════════════════════════
                7. QUICK STATS — Numeric Entity Cards
            ═══════════════════════════════════════════════ */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              {[
                { label: 'Products',  value: analytics.entities.products,  icon: <Package size={20}/>,      color: 'text-orange-500',  bg: 'bg-orange-50',  border: 'border-orange-100' },
                { label: 'Buyers',    value: analytics.entities.buyers,    icon: <ShoppingCart size={20}/>, color: 'text-violet-500',  bg: 'bg-violet-50',  border: 'border-violet-100' },
                { label: 'Suppliers', value: analytics.entities.suppliers, icon: <Truck size={20}/>,        color: 'text-emerald-500', bg: 'bg-emerald-50', border: 'border-emerald-100' },
                { label: 'Users',     value: analytics.entities.users,     icon: <Users size={20}/>,        color: 'text-blue-500',    bg: 'bg-blue-50',    border: 'border-blue-100' },
              ].map(({ label, value, icon, color, bg, border }) => (
                <div key={label} className={`bg-white rounded-2xl border ${border} shadow-sm p-5 flex items-center gap-4`}>
                  <div className={`${bg} ${color} p-3 rounded-xl`}>{icon}</div>
                  <div>
                    <p className="text-3xl font-extrabold text-slate-800">{value}</p>
                    <p className="text-xs text-slate-500 font-medium mt-0.5">{label}</p>
                  </div>
                </div>
              ))}
            </div>

            {/* ═══════════════════════════════════════════════
                8. SALES BY LOCATION — 4 DONUT CHARTS
            ═══════════════════════════════════════════════ */}
            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-100 bg-slate-50/40">
                <h3 className="text-sm font-semibold text-slate-700 flex items-center gap-2">
                  <MapPin size={15} className="text-rose-500"/> Sales by Location
                </h3>
              </div>
              <div className="p-5 grid grid-cols-2 lg:grid-cols-4 gap-6">
                {[
                  { title: 'By Country', data: analytics.location.country, colors: ['#3b82f6','#60a5fa','#93c5fd','#bfdbfe','#dbeafe'] },
                  { title: 'By State',   data: analytics.location.state,   colors: ['#10b981','#34d399','#6ee7b7','#a7f3d0','#d1fae5'] },
                  { title: 'By City',    data: analytics.location.city,    colors: ['#f59e0b','#fbbf24','#fcd34d','#fde68a','#fef3c7'] },
                  { title: 'By Area',    data: analytics.location.area,    colors: ['#8b5cf6','#a78bfa','#c4b5fd','#ddd6fe','#ede9fe'] },
                ].map(({ title, data, colors }) => (
                  <div key={title}>
                    <h4 className="text-xs font-semibold text-slate-500 uppercase tracking-wide mb-3">{title}</h4>
                    <DonutChartComponent
                      data={data}
                      colors={colors}
                      height={180}
                      valueFormatter={formatINR}
                      showPercentageLegend
                      innerRadius="45%"
                    />
                  </div>
                ))}
              </div>
            </div>

            {/* ═══════════════════════════════════════════════
                9–10. TABLES: Top Buyers + Recent Products
            ═══════════════════════════════════════════════ */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">

              {/* Top Buyers Analytics */}
              <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden flex flex-col">
                <div className="px-5 py-4 border-b border-slate-100 bg-slate-50/40 flex items-center justify-between">
                  <h3 className="text-sm font-semibold text-slate-700 flex items-center gap-2">
                    <Zap size={14} className="text-amber-500"/> Top Buyers Analytics
                  </h3>
                  <button onClick={() => navigate('/buyers')} className="text-xs text-indigo-600 hover:text-indigo-800 font-medium flex items-center gap-1">
                    View All <ArrowRight size={12}/>
                  </button>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm text-slate-600 whitespace-nowrap">
                    <thead className="bg-slate-50 text-slate-400 text-xs uppercase">
                      <tr>
                        <th className="px-5 py-3 font-medium">Buyer Name</th>
                        <th className="px-5 py-3 font-medium text-center">Invoices</th>
                        <th className="px-5 py-3 font-medium">Total Sales</th>
                        <th className="px-5 py-3 font-medium">Pending Balance</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {analytics.topBuyers.length === 0 ? (
                        <tr><td colSpan={4} className="px-5 py-10 text-center text-slate-400">No buyer data in this period</td></tr>
                      ) : analytics.topBuyers.map((b) => (
                        <tr key={b.id} className="hover:bg-slate-50/70 transition-colors">
                          <td className="px-5 py-3 font-medium text-slate-800">{b.name}</td>
                          <td className="px-5 py-3 text-center">
                            <span className="px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 text-xs font-semibold">{b.invoices}</span>
                          </td>
                          <td className="px-5 py-3 font-semibold text-emerald-600">{formatINR(b.amount)}</td>
                          <td className="px-5 py-3">
                            {b.pending > 0 ? (
                              <span className="font-semibold text-amber-500">{formatINR(b.pending)}</span>
                            ) : (
                              <span className="text-xs text-emerald-600 font-medium">Cleared ✓</span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Recent Products */}
              <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden flex flex-col">
                <div className="px-5 py-4 border-b border-slate-100 bg-slate-50/40 flex items-center justify-between">
                  <h3 className="text-sm font-semibold text-slate-700 flex items-center gap-2">
                    <Package size={14} className="text-emerald-500"/> Recent Products
                  </h3>
                  <button onClick={() => navigate('/products')} className="text-xs text-indigo-600 hover:text-indigo-800 font-medium flex items-center gap-1">
                    View All <ArrowRight size={12}/>
                  </button>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm text-slate-600 whitespace-nowrap">
                    <thead className="bg-slate-50 text-slate-400 text-xs uppercase">
                      <tr>
                        <th className="px-5 py-3 font-medium">Product Name</th>
                        <th className="px-5 py-3 font-medium">SKU</th>
                        <th className="px-5 py-3 font-medium">Price</th>
                        <th className="px-5 py-3 font-medium">Stock</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {analytics.recentProducts.length === 0 ? (
                        <tr><td colSpan={4} className="px-5 py-10 text-center text-slate-400">No products found</td></tr>
                      ) : analytics.recentProducts.map((p) => (
                        <tr key={p.id} className="hover:bg-slate-50/70 transition-colors">
                          <td className="px-5 py-3 font-medium text-slate-800">{p.name}</td>
                          <td className="px-5 py-3">
                            <code className="text-[10px] bg-slate-100 text-slate-500 px-1.5 py-0.5 rounded font-mono">{p.sku}</code>
                          </td>
                          <td className="px-5 py-3 font-semibold text-emerald-600">{formatINR(p.price)}</td>
                          <td className="px-5 py-3">
                            <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                              p.stock > 10 ? 'bg-emerald-100 text-emerald-700' :
                              p.stock > 0  ? 'bg-amber-100 text-amber-700' :
                                             'bg-red-100 text-red-700'
                            }`}>
                              {p.stock > 0 ? p.stock : 'Out of Stock'}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>

          </div>
        )}
      </div>
    </Layout>
  );
};

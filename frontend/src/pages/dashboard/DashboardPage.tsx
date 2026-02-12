import React, { useEffect, useState } from 'react';
import { Layout } from '../../components/layout/Layout';
import { api } from '../../lib/api';
import { KpiCard } from '../../components/ui/KpiCard';
import {
  Users,
  Truck,
  ShoppingCart,
  Package,
  FileText,
  CheckCircle,
  IndianRupee,
} from 'lucide-react';

type StatsResponse = {
  totalUsers: number;
  totalSuppliers: number;
  totalBuyers: number;
  totalProducts: number;
  invoiceDraft: number;
  invoiceCompleted: number;
};

type RevenueResponse = {
  totalRevenue: number;
};

const formatINR = (value: number): string =>
  new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' }).format(
    value,
  );

export const DashboardPage: React.FC = () => {
  const [stats, setStats] = useState<StatsResponse | null>(null);
  const [revenue, setRevenue] = useState<number | null>(null);
  const [revenueLoading, setRevenueLoading] = useState(true);

  const fetchStats = async () => {
    const res = await api.get<StatsResponse>('/dashboard/stats');
    setStats(res.data);
  };

  const fetchRevenue = async () => {
    try {
      const res = await api.get<RevenueResponse>('/analytics/total-revenue');
      setRevenue(res.data.totalRevenue);
    } catch {
      setRevenue(0);
    } finally {
      setRevenueLoading(false);
    }
  };

  useEffect(() => {
    fetchStats();
    fetchRevenue();
  }, []);

  return (
    <Layout>
      <div className="space-y-6">
        {/* KPI Cards Grid - Strict Single Row */}
        <div className="grid grid-cols-6 gap-3">
          <KpiCard
            label="Total Users"
            value={stats?.totalUsers ?? '–'}
            gradient="linear-gradient(135deg,#3b82f6,#2563eb)"
            icon={<Users size={20} />}
          />
          <KpiCard
            label="Total Suppliers"
            value={stats?.totalSuppliers ?? '–'}
            gradient="linear-gradient(135deg,#22c55e,#16a34a)"
            icon={<Truck size={20} />}
          />
          <KpiCard
            label="Total Buyers"
            value={stats?.totalBuyers ?? '–'}
            gradient="linear-gradient(135deg,#a855f7,#7c3aed)"
            icon={<ShoppingCart size={20} />}
          />
          <KpiCard
            label="Total Products"
            value={stats?.totalProducts ?? '–'}
            gradient="linear-gradient(135deg,#f97316,#ea580c)"
            icon={<Package size={20} />}
          />
          <KpiCard
            label="Draft Invoices"
            value={stats?.invoiceDraft ?? '–'}
            gradient="linear-gradient(135deg,#eab308,#ca8a04)"
            icon={<FileText size={20} />}
          />
          <KpiCard
            label="Completed Invoices"
            value={stats?.invoiceCompleted ?? '–'}
            gradient="linear-gradient(135deg,#14b8a6,#0d9488)"
            icon={<CheckCircle size={20} />}
          />
        </div>

        {/* Revenue Card - Right Aligned */}
        <div className="flex justify-end">
          <div className="w-full sm:w-[320px]">
            <KpiCard
              label="Total Revenue"
              value={
                revenueLoading
                  ? '–'
                  : formatINR(revenue ?? 0)
              }
              gradient="linear-gradient(135deg,#7c3aed,#6d28d9,#4c1d95)"
              icon={<IndianRupee size={24} />}
            />
          </div>
        </div>
      </div>
    </Layout>
  );
};

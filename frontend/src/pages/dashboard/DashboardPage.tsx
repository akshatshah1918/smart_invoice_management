import React, { useEffect, useState } from 'react';
import { Layout } from '../../components/layout/Layout';
import { api } from '../../lib/api';
import { KpiCard } from '../../components/ui/KpiCard';

type StatsResponse = {
  totalUsers: number;
  totalSuppliers: number;
  totalBuyers: number;
  totalProducts: number;
  invoiceDraft: number;
  invoiceCompleted: number;
};

export const DashboardPage: React.FC = () => {
  const [stats, setStats] = useState<StatsResponse | null>(null);

  const fetchStats = async () => {
    const res = await api.get<StatsResponse>('/dashboard/stats');
    setStats(res.data);
  };

  useEffect(() => {
    fetchStats();
  }, []);

  return (
    <Layout>
      <div className="space-y-6">
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <KpiCard
            label="Total Users"
            value={stats?.totalUsers ?? '–'}
            gradient="linear-gradient(135deg,#3b82f6,#6366f1)"
          />
          <KpiCard
            label="Total Suppliers"
            value={stats?.totalSuppliers ?? '–'}
            gradient="linear-gradient(135deg,#22c55e,#14b8a6)"
          />
          <KpiCard
            label="Total Buyers"
            value={stats?.totalBuyers ?? '–'}
            gradient="linear-gradient(135deg,#a855f7,#6366f1)"
          />
          <KpiCard
            label="Total Products"
            value={stats?.totalProducts ?? '–'}
            gradient="linear-gradient(135deg,#f97316,#facc15)"
          />
          <KpiCard
            label="Invoice Draft"
            value={stats?.invoiceDraft ?? '–'}
            gradient="linear-gradient(135deg,#0ea5e9,#6366f1)"
          />
          <KpiCard
            label="Invoice Completed"
            value={stats?.invoiceCompleted ?? '–'}
            gradient="linear-gradient(135deg,#22c55e,#16a34a)"
          />
        </div>
      </div>
    </Layout>
  );
};


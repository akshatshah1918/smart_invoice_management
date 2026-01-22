import React from 'react';
import { Layout } from '../../components/layout/Layout';

export const OrdersPage: React.FC = () => {
  return (
    <Layout>
      <div>
        <h2 className="text-lg font-semibold text-slate-900 mb-2">Orders</h2>
        <p className="text-xs text-slate-400">
          Placeholder for orders listing. Extend with real order data as needed.
        </p>
      </div>
    </Layout>
  );
};


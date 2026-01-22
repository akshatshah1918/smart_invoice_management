import React from 'react';
import { Layout } from '../../components/layout/Layout';

export const PaymentsPage: React.FC = () => {
  return (
    <Layout>
      <div>
        <h2 className="text-lg font-semibold text-slate-900 mb-2">Payments</h2>
        <p className="text-xs text-slate-400">
          Placeholder for payments listing. Extend with real payment data as needed.
        </p>
      </div>
    </Layout>
  );
};


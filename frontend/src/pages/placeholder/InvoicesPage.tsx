import React from 'react';
import { Layout } from '../../components/layout/Layout';

export const InvoicesPage: React.FC = () => {
  return (
    <Layout>
      <div>
        <h2 className="text-lg font-semibold text-slate-900 mb-2">Invoices</h2>
        <p className="text-xs text-slate-400">
          Placeholder for invoices listing. Extend with real invoice data as needed.
        </p>
      </div>
    </Layout>
  );
};


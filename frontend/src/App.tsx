import React from 'react';
import { Route, Routes, Navigate } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { ToastProvider } from './components/ui/ToastContext';
import { ProtectedRoute } from './components/ProtectedRoute';
import { LoginPage } from './pages/auth/LoginPage';
import { DashboardPage } from './pages/dashboard/DashboardPage';
import { UsersPage } from './pages/users/UsersPage';
import { BuyersPage } from './pages/buyers/BuyersPage';
import { SuppliersPage } from './pages/suppliers/SuppliersPage';
import { ProductsPage } from './pages/products/ProductsPage';
import { RolesPage } from './pages/roles/RolesPage';
import { PermissionsPage } from './pages/permissions/PermissionsPage';
import { InvoicesPage } from './pages/invoices/InvoicesPage';
import { CreateInvoicePage } from './pages/invoices/CreateInvoicePage';
import { PaymentsPage } from './pages/placeholder/PaymentsPage';
import { OrdersPage } from './pages/placeholder/OrdersPage';
import { DaybookPage } from './pages/daybook/DaybookPage';

import { BuyerDetailsPage } from './pages/buyers/BuyerDetailsPage';

const App: React.FC = () => {
  return (
    <AuthProvider>
      <ToastProvider>
        <Routes>
          <Route path="/" element={<Navigate to="/login" replace />} />
          <Route path="/login" element={<LoginPage />} />

          <Route element={<ProtectedRoute />}>
            <Route path="/dashboard" element={<DashboardPage />} />
            <Route path="/users" element={<UsersPage />} />
            <Route path="/buyers" element={<BuyersPage />} />
            <Route path="/buyers/create" element={<BuyersPage />} />
            <Route path="/buyers/:id" element={<BuyerDetailsPage />} />
            <Route path="/suppliers" element={<SuppliersPage />} />
            <Route path="/products" element={<ProductsPage />} />
            <Route path="/products/create" element={<ProductsPage />} />
            <Route path="/roles" element={<RolesPage />} />
            <Route path="/permissions" element={<PermissionsPage />} />
            <Route path="/invoices" element={<InvoicesPage />} />
            <Route path="/invoices/new" element={<CreateInvoicePage />} />
            <Route path="/invoices/create" element={<CreateInvoicePage />} />
            <Route path="/invoices/:id/edit" element={<CreateInvoicePage />} />
            <Route path="/payments" element={<PaymentsPage />} />
            <Route path="/orders" element={<OrdersPage />} />
            <Route path="/daybook" element={<DaybookPage />} />
          </Route>

          <Route path="*" element={<Navigate to="/dashboard" replace />} />
        </Routes>
      </ToastProvider>
    </AuthProvider>
  );
};

export default App;

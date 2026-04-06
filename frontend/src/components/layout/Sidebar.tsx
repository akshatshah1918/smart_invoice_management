import React from 'react';
import { NavLink } from 'react-router-dom';
import { motion } from 'framer-motion';
import { LayoutDashboard, Users, Shield, KeyRound, Truck, ShoppingBag, Package, FileText, CreditCard, ShoppingCart, UserCircle } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { getRoleConfig } from '../../config/roles';

type NavItem = {
  to: string;
  label: string;
  icon: React.ReactNode;
};

const navItems: NavItem[] = [
  { to: '/dashboard', label: 'Dashboard', icon: <LayoutDashboard size={18} /> },
  { to: '/users', label: 'Users', icon: <Users size={18} /> },
  { to: '/roles', label: 'Roles', icon: <Shield size={18} /> },
  { to: '/permissions', label: 'Permissions', icon: <KeyRound size={18} /> },
  { to: '/suppliers', label: 'Suppliers', icon: <Truck size={18} /> },
  { to: '/buyers', label: 'Buyers', icon: <ShoppingBag size={18} /> },
  { to: '/products', label: 'Products', icon: <Package size={18} /> },
  { to: '/invoices', label: 'Invoices', icon: <FileText size={18} /> },
  { to: '/payments', label: 'Payments', icon: <CreditCard size={18} /> },
  { to: '/orders', label: 'Orders', icon: <ShoppingCart size={18} /> }
];

export const Sidebar: React.FC = () => {
  const { user } = useAuth();
  const roleConfig = user ? getRoleConfig(user.role.key) : null;

  return (
    <aside className="w-64 fixed top-0 left-0 h-screen bg-white border-r border-slate-200 shadow-sm flex flex-col z-40">
      <div className="px-6 py-5 border-b border-slate-100 flex-shrink-0">
        <motion.div
          initial={{ opacity: 0, y: -8 }}
          animate={{ opacity: 1, y: 0 }}
          className="text-xl font-semibold text-slate-800 tracking-tight"
        >
          Invoice Management
        </motion.div>
      </div>

      <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
        {navItems.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            className={({ isActive }) =>
              `flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${isActive
                ? 'bg-primary-600 text-white'
                : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
              }`
            }
          >
            {({ isActive }) => (
              <>
                <span className={isActive ? 'text-white' : 'text-slate-400'}>{item.icon}</span>
                <span>{item.label}</span>
              </>
            )}
          </NavLink>
        ))}
      </nav>

      {/* User Profile Section */}
      {user && (
        <div className="p-4 border-t border-slate-100 flex-shrink-0">
          <div className="flex items-center gap-3 px-2">
            <div className="w-10 h-10 rounded-full bg-primary-50 flex items-center justify-center text-primary-600">
              <UserCircle size={24} />
            </div>
            <div className="flex flex-col overflow-hidden">
              <span className="text-sm font-semibold text-slate-800 truncate">
                {roleConfig?.label ?? user.role.name}
              </span>
              <span className="text-xs text-slate-500 truncate" title={user.email}>
                {user.email}
              </span>
            </div>
          </div>
        </div>
      )}
    </aside>
  );
};

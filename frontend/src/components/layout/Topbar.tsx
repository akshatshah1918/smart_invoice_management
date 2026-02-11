import React from 'react';
import { useAuth } from '../../context/AuthContext';
import { getRoleConfig } from '../../config/roles';

export const Topbar: React.FC = () => {
  const { user, logout } = useAuth();
  const roleConfig = user ? getRoleConfig(user.role.key) : null;

  return (
    <header className="h-16 bg-white border-b border-slate-200 flex items-center justify-between px-6">
      <div>
        <h1 className="text-lg font-semibold text-slate-800">
          {roleConfig?.dashboardTitle ?? 'Dashboard'}
        </h1>
        <p className="text-xs text-slate-400">Monitor and manage your operations</p>
      </div>
      <div className="flex items-center gap-4">
        {user && (
          <div className="text-right">
            <div className="text-sm font-medium text-slate-700">{user.email}</div>
            <div className="text-xs text-primary-600 font-semibold">
              {roleConfig?.label ?? user.role.key}
            </div>
          </div>
        )}
        <button
          onClick={logout}
          className="px-3 py-1.5 rounded-full text-sm font-medium border border-slate-200 text-slate-700 hover:bg-slate-50"
        >
          Logout
        </button>
      </div>
    </header>
  );
};



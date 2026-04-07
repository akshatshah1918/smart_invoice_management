import React, { useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { getRoleConfig } from '../../config/roles';
import { Modal } from '../ui/Modal';
import { LogOut, AlertCircle } from 'lucide-react';

export const Topbar: React.FC = () => {
  const { user, logout } = useAuth();
  const [showConfirm, setShowConfirm] = useState(false);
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
          onClick={() => setShowConfirm(true)}
          className="flex items-center gap-2 px-4 py-1.5 rounded-full text-sm font-medium border border-slate-200 text-slate-700 hover:bg-slate-50 hover:text-rose-600 hover:border-rose-200 transition-all shadow-sm"
        >
          <LogOut size={14} />
          Logout
        </button>
      </div>

      <Modal
        open={showConfirm}
        onClose={() => setShowConfirm(false)}
        title="Confirm Logout"
        size="sm"
      >
        <div className="space-y-4 py-2">
          <div className="flex items-start gap-4">
            <div className="w-10 h-10 rounded-full bg-rose-50 flex items-center justify-center shrink-0">
              <AlertCircle className="text-rose-500" size={20} />
            </div>
            <div>
              <p className="text-sm font-medium text-slate-900">Are you sure you want to log out?</p>
              <p className="text-xs text-slate-500 mt-1">You will need to enter your credentials again to access your account.</p>
            </div>
          </div>

          <div className="flex items-center gap-3 pt-2">
            <button
              onClick={() => setShowConfirm(false)}
              className="flex-1 px-4 py-2 rounded-lg text-sm font-medium border border-slate-200 text-slate-600 hover:bg-slate-50 transition-colors"
            >
              Cancel
            </button>
            <button
              onClick={logout}
              className="flex-1 px-4 py-2 rounded-lg text-sm font-medium bg-rose-600 text-white hover:bg-rose-500 shadow-sm transition-colors"
            >
              Log Out
            </button>
          </div>
        </div>
      </Modal>
    </header>
  );
};



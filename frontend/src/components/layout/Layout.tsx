import React from 'react';
import { Sidebar } from './Sidebar';
import { Topbar } from './Topbar';

export const Layout: React.FC<{ children: React.ReactNode; hideSidebar?: boolean }> = ({ children, hideSidebar = false }) => {
  return (
    <div className="min-h-screen flex bg-slate-50">
      {!hideSidebar && <Sidebar />}
      <div className={`flex-1 flex flex-col min-w-0 ${!hideSidebar ? 'ml-64' : ''}`}>
        {!hideSidebar && <Topbar />}
        <main className="flex-1 p-6 overflow-y-auto w-full">
          {children}
        </main>
      </div>
    </div>
  );
};


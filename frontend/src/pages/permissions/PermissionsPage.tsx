import React, { useEffect, useState } from 'react';
import { Layout } from '../../components/layout/Layout';
import { api } from '../../lib/api';

type Permission = { id: number; name: string; key: string };

export const PermissionsPage: React.FC = () => {
  const [grouped, setGrouped] = useState<Record<string, Permission[]>>({});

  useEffect(() => {
    const load = async () => {
      const res = await api.get<Record<string, Permission[]>>('/permissions');
      setGrouped(res.data);
    };
    load();
  }, []);

  return (
    <Layout>
      <div className="mb-4">
        <h2 className="text-lg font-semibold text-slate-900">Permissions</h2>
        <p className="text-xs text-slate-400">System permissions grouped by module.</p>
      </div>
      <div className="space-y-4">
        {Object.entries(grouped).map(([module, permissions]) => (
          <div key={module} className="bg-white rounded-xl shadow-sm border border-slate-100">
            <div className="px-4 py-2 border-b border-slate-100">
              <h3 className="text-xs font-semibold text-slate-600 uppercase">{module}</h3>
            </div>
            <div className="px-4 py-3 text-sm text-slate-700 flex flex-wrap gap-2">
              {permissions.map((p) => (
                <span
                  key={p.id}
                  className="px-2 py-1 rounded-full text-xs bg-slate-50 border border-slate-200"
                >
                  {p.key}
                </span>
              ))}
            </div>
          </div>
        ))}
      </div>
    </Layout>
  );
};


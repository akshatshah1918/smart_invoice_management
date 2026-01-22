import React, { useEffect, useState } from 'react';
import { Layout } from '../../components/layout/Layout';
import { DataTable } from '../../components/ui/DataTable';
import { api } from '../../lib/api';
import { useAuth } from '../../context/AuthContext';
import { Modal } from '../../components/ui/Modal';
import { useToast } from '../../components/ui/ToastContext';

type Permission = { id: number; name: string; key: string };
type RolePermission = { permission: Permission };
type RoleRow = { id: number; name: string; key: string; permissions: RolePermission[] };

export const RolesPage: React.FC = () => {
  const [roles, setRoles] = useState<RoleRow[]>([]);
  const [permissionsGrouped, setPermissionsGrouped] = useState<Record<string, Permission[]>>({});
  const [openModal, setOpenModal] = useState(false);
  const [editing, setEditing] = useState<RoleRow | null>(null);
  const [selectedPermIds, setSelectedPermIds] = useState<number[]>([]);
  const { hasPermission } = useAuth();
  const { showToast } = useToast();

  const fetchRoles = async () => {
    const res = await api.get<RoleRow[]>('/roles');
    setRoles(res.data);
  };

  const fetchPermissions = async () => {
    const res = await api.get<Record<string, Permission[]>>('/permissions');
    setPermissionsGrouped(res.data);
  };

  useEffect(() => {
    fetchRoles();
    fetchPermissions();
  }, []);

  const openPermissionsModal = (role: RoleRow) => {
    setEditing(role);
    setSelectedPermIds(role.permissions.map((rp) => rp.permission.id));
    setOpenModal(true);
  };

  const togglePerm = (id: number) => {
    setSelectedPermIds((prev) =>
      prev.includes(id) ? prev.filter((p) => p !== id) : [...prev, id]
    );
  };

  const handleSave = async () => {
    if (!editing) return;
    await api.put(`/roles/${editing.id}/permissions`, { permissionIds: selectedPermIds });
    showToast('Permissions updated');
    setOpenModal(false);
    setEditing(null);
    fetchRoles();
  };

  return (
    <Layout>
      <div className="flex items-center justify-between mb-4">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">Roles</h2>
          <p className="text-xs text-slate-400">Role definitions and permission sets.</p>
        </div>
      </div>
      <DataTable<RoleRow>
        columns={[
          { key: 'name', header: 'Name' },
          { key: 'key', header: 'Key' },
          {
            key: 'permissions',
            header: 'Permissions',
            render: (row) => row.permissions.map((rp) => rp.permission.key).join(', ')
          }
        ]}
        data={roles}
        showArchived={false}
        onShowArchivedChange={() => {}}
        searchableFields={['name', 'key'] as any}
        onSearchChange={() => {}}
        actions={(row) =>
          hasPermission('role.update') && (
            <button
              onClick={() => openPermissionsModal(row)}
              className="px-2 py-1 text-xs rounded border border-slate-200 text-slate-700 hover:bg-slate-50"
            >
              Edit Permissions
            </button>
          )
        }
      />

      <Modal
        open={openModal}
        title={editing ? `Permissions • ${editing.name}` : 'Permissions'}
        onClose={() => {
          setOpenModal(false);
          setEditing(null);
        }}
      >
        <div className="max-h-80 overflow-y-auto space-y-4">
          {Object.entries(permissionsGrouped).map(([module, perms]) => (
            <div key={module}>
              <h3 className="text-xs font-semibold text-slate-500 uppercase mb-1">{module}</h3>
              <div className="grid grid-cols-2 gap-2">
                {perms.map((p) => (
                  <label
                    key={p.id}
                    className="flex items-center gap-2 text-xs text-slate-600"
                  >
                    <input
                      type="checkbox"
                      checked={selectedPermIds.includes(p.id)}
                      onChange={() => togglePerm(p.id)}
                      className="rounded border-slate-300 text-primary-500 focus:ring-primary-500"
                    />
                    {p.key}
                  </label>
                ))}
              </div>
            </div>
          ))}
        </div>
        <div className="flex justify-end gap-2 mt-4">
          <button
            onClick={() => {
              setOpenModal(false);
              setEditing(null);
            }}
            className="px-3 py-1.5 rounded-lg text-sm border border-slate-200 text-slate-700 hover:bg-slate-50"
          >
            Cancel
          </button>
          <button
            onClick={handleSave}
            className="px-3 py-1.5 rounded-lg text-sm bg-primary-600 text-white hover:bg-primary-500"
          >
            Save
          </button>
        </div>
      </Modal>
    </Layout>
  );
};


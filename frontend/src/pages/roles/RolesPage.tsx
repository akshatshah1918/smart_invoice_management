import React, { useEffect, useState } from 'react';
import { Layout } from '../../components/layout/Layout';
import { DataTable } from '../../components/ui/DataTable';
import { KpiCard } from '../../components/ui/KpiCard';
import { Badge } from '../../components/ui/Badge';
import { Modal } from '../../components/ui/Modal';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { api } from '../../lib/api';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../components/ui/ToastContext';
import { ShieldCheck, Users, Key, Layers } from 'lucide-react';

/* ───── Types ───── */

type Permission = { id: number; name: string; key: string };
type RolePermission = { permission: Permission };
type RoleRow = {
  id: number;
  name: string;
  key: string;
  createdAt: string;
  permissions: RolePermission[];
  _count?: { users: number };
};

type RoleStats = {
  totalRoles: number;
  totalUsers: number;
  avgPermissions: number;
  totalPermissions: number;
};

type PaginatedResponse = {
  data: RoleRow[];
  total: number;
  page: number;
  totalPages: number;
};

/* ───── Component ───── */

export const RolesPage: React.FC = () => {
  const [roles, setRoles] = useState<RoleRow[]>([]);
  const [stats, setStats] = useState<RoleStats | null>(null);
  const [permissionsGrouped, setPermissionsGrouped] = useState<Record<string, Permission[]>>({});
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  // Modals
  const [permModal, setPermModal] = useState(false);
  const [addModal, setAddModal] = useState(false);
  const [editModal, setEditModal] = useState(false);
  const [deleteDialog, setDeleteDialog] = useState(false);

  const [editing, setEditing] = useState<RoleRow | null>(null);
  const [selectedPermIds, setSelectedPermIds] = useState<number[]>([]);

  // Add role form
  const [newRoleName, setNewRoleName] = useState('');
  const [newRoleKey, setNewRoleKey] = useState('');

  // Edit role form
  const [editName, setEditName] = useState('');
  const [editKey, setEditKey] = useState('');

  // Delete target
  const [deleteTarget, setDeleteTarget] = useState<RoleRow | null>(null);

  const { hasPermission } = useAuth();
  const { showToast } = useToast();

  /* ── Fetchers ── */

  const fetchStats = async () => {
    try {
      const res = await api.get<RoleStats>('/roles/stats');
      setStats(res.data);
    } catch {
      /* silent */
    }
  };

  const fetchRoles = async () => {
    try {
      const res = await api.get<PaginatedResponse>('/roles', {
        params: { page, limit: pageSize },
      });
      setRoles(res.data.data);
      setTotal(res.data.total);
    } catch {
      /* silent */
    }
  };

  const fetchPermissions = async () => {
    const res = await api.get<Record<string, Permission[]>>('/permissions');
    setPermissionsGrouped(res.data);
  };

  useEffect(() => {
    fetchStats();
    fetchPermissions();
  }, []);

  useEffect(() => {
    fetchRoles();
  }, [page, pageSize]);

  /* ── Permissions Modal ── */

  const openPermissionsModal = (role: RoleRow) => {
    setEditing(role);
    setSelectedPermIds(role.permissions.map((rp) => rp.permission.id));
    setPermModal(true);
  };

  const togglePerm = (id: number) => {
    setSelectedPermIds((prev) =>
      prev.includes(id) ? prev.filter((p) => p !== id) : [...prev, id]
    );
  };

  const handleSavePermissions = async () => {
    if (!editing) return;
    await api.put(`/roles/${editing.id}/permissions`, { permissionIds: selectedPermIds });
    showToast('Permissions updated');
    setPermModal(false);
    setEditing(null);
    fetchRoles();
    fetchStats();
  };

  /* ── Add Role ── */

  const handleAddRole = async () => {
    if (!newRoleName.trim() || !newRoleKey.trim()) return;
    await api.post('/roles', { name: newRoleName.trim(), key: newRoleKey.trim().toUpperCase() });
    showToast('Role created');
    setAddModal(false);
    setNewRoleName('');
    setNewRoleKey('');
    fetchRoles();
    fetchStats();
  };

  /* ── Edit Role ── */

  const openEditModal = (role: RoleRow) => {
    setEditing(role);
    setEditName(role.name);
    setEditKey(role.key);
    setEditModal(true);
  };

  const handleEditRole = async () => {
    if (!editing) return;
    await api.put(`/roles/${editing.id}`, { name: editName.trim(), key: editKey.trim() });
    showToast('Role updated');
    setEditModal(false);
    setEditing(null);
    fetchRoles();
    fetchStats();
  };

  /* ── Delete Role ── */

  const openDeleteDialog = (role: RoleRow) => {
    setDeleteTarget(role);
    setDeleteDialog(true);
  };

  const handleDeleteRole = async () => {
    if (!deleteTarget) return;
    await api.delete(`/roles/${deleteTarget.id}`);
    showToast('Role deleted');
    setDeleteDialog(false);
    setDeleteTarget(null);
    fetchRoles();
    fetchStats();
  };

  /* ── Helpers ── */

  const formatDate = (iso: string) => {
    try {
      return new Date(iso).toLocaleDateString('en-IN', {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
      });
    } catch {
      return '—';
    }
  };

  /* ── Render ── */

  return (
    <Layout>
      <div className="space-y-6">

        {/* ── KPI Cards ── */}
        <div className="grid grid-cols-4 gap-4">
          <KpiCard
            label="Total Roles"
            value={stats?.totalRoles ?? '–'}
            gradient="linear-gradient(135deg,#6366f1,#4f46e5)"
            icon={<ShieldCheck size={20} />}
          />
          <KpiCard
            label="Total Users"
            value={stats?.totalUsers ?? '–'}
            gradient="linear-gradient(135deg,#3b82f6,#2563eb)"
            icon={<Users size={20} />}
          />
          <KpiCard
            label="Avg Permissions"
            value={stats?.avgPermissions ?? '–'}
            gradient="linear-gradient(135deg,#f59e0b,#d97706)"
            icon={<Key size={20} />}
          />
          <KpiCard
            label="Total Permissions"
            value={stats?.totalPermissions ?? '–'}
            gradient="linear-gradient(135deg,#10b981,#059669)"
            icon={<Layers size={20} />}
          />
        </div>

        {/* ── Header ── */}
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">Roles Management</h2>
            <p className="text-xs text-slate-400">Manage who can access which parts of the system</p>
          </div>
          {hasPermission('role.create') && (
            <button
              onClick={() => setAddModal(true)}
              className="px-4 py-2 rounded-lg text-sm font-medium bg-primary-600 text-white hover:bg-primary-500 transition-colors shadow-sm"
            >
              + Add Role
            </button>
          )}
        </div>

        {/* ── Table ── */}
        <DataTable<RoleRow>
          columns={[
            { key: 'name', header: 'Role Name' },
            {
              key: 'permissions',
              header: 'Permissions',
              render: (row) => (
                <Badge
                  label={`${row.permissions.length} permission${row.permissions.length !== 1 ? 's' : ''}`}
                  variant="blue"
                />
              ),
            },
            {
              key: 'users',
              header: 'Users',
              render: (row) => (
                <Badge
                  label={`${row._count?.users ?? 0} user${(row._count?.users ?? 0) !== 1 ? 's' : ''}`}
                  variant="gray"
                />
              ),
            },
            {
              key: 'status',
              header: 'Status',
              render: (row) => {
                const userCount = row._count?.users ?? 0;
                return userCount > 0
                  ? <Badge label="Active" variant="green" />
                  : <Badge label="Inactive" variant="gray" />;
              },
            },
            {
              key: 'createdAt',
              header: 'Created',
              render: (row) => (
                <span className="text-xs text-slate-500">{formatDate(row.createdAt)}</span>
              ),
            },
          ]}
          data={roles}
          total={total}
          page={page}
          pageSize={pageSize}
          onPageChange={setPage}
          onPageSizeChange={(size) => {
            setPageSize(size);
            setPage(1);
          }}
          showArchived={false}
          onShowArchivedChange={() => { }}
          searchableFields={['name', 'key'] as any}
          onSearchChange={() => { }}
          actions={(row) => (
            <div className="inline-flex items-center gap-1">
              {hasPermission('role.update') && (
                <button
                  onClick={() => openEditModal(row)}
                  className="px-2 py-1 text-xs rounded border border-slate-200 text-slate-700 hover:bg-slate-50 transition-colors"
                >
                  Edit
                </button>
              )}
              {hasPermission('role.update') && (
                <button
                  onClick={() => openPermissionsModal(row)}
                  className="px-2 py-1 text-xs rounded border border-blue-200 text-blue-700 hover:bg-blue-50 transition-colors"
                >
                  Manage Permissions
                </button>
              )}
              {hasPermission('role.delete') && (
                <button
                  onClick={() => openDeleteDialog(row)}
                  className="px-2 py-1 text-xs rounded border border-red-200 text-red-700 hover:bg-red-50 transition-colors"
                >
                  Delete
                </button>
              )}
            </div>
          )}
        />
      </div>

      {/* ── Permissions Modal ── */}
      <Modal
        open={permModal}
        title={editing ? `Permissions • ${editing.name}` : 'Permissions'}
        onClose={() => {
          setPermModal(false);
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
              setPermModal(false);
              setEditing(null);
            }}
            className="px-3 py-1.5 rounded-lg text-sm border border-slate-200 text-slate-700 hover:bg-slate-50"
          >
            Cancel
          </button>
          <button
            onClick={handleSavePermissions}
            className="px-3 py-1.5 rounded-lg text-sm bg-primary-600 text-white hover:bg-primary-500"
          >
            Save
          </button>
        </div>
      </Modal>

      {/* ── Add Role Modal ── */}
      <Modal
        open={addModal}
        title="Add New Role"
        onClose={() => {
          setAddModal(false);
          setNewRoleName('');
          setNewRoleKey('');
        }}
      >
        <div className="space-y-3">
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Role Name</label>
            <input
              value={newRoleName}
              onChange={(e) => setNewRoleName(e.target.value)}
              placeholder="e.g. Manager"
              className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-primary-100 focus:border-primary-400"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Role Key</label>
            <input
              value={newRoleKey}
              onChange={(e) => setNewRoleKey(e.target.value)}
              placeholder="e.g. MANAGER"
              className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-primary-100 focus:border-primary-400"
            />
          </div>
        </div>
        <div className="flex justify-end gap-2 mt-4">
          <button
            onClick={() => {
              setAddModal(false);
              setNewRoleName('');
              setNewRoleKey('');
            }}
            className="px-3 py-1.5 rounded-lg text-sm border border-slate-200 text-slate-700 hover:bg-slate-50"
          >
            Cancel
          </button>
          <button
            onClick={handleAddRole}
            className="px-3 py-1.5 rounded-lg text-sm bg-primary-600 text-white hover:bg-primary-500"
          >
            Create Role
          </button>
        </div>
      </Modal>

      {/* ── Edit Role Modal ── */}
      <Modal
        open={editModal}
        title={editing ? `Edit Role • ${editing.name}` : 'Edit Role'}
        onClose={() => {
          setEditModal(false);
          setEditing(null);
        }}
      >
        <div className="space-y-3">
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Role Name</label>
            <input
              value={editName}
              onChange={(e) => setEditName(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-primary-100 focus:border-primary-400"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Role Key</label>
            <input
              value={editKey}
              onChange={(e) => setEditKey(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-primary-100 focus:border-primary-400"
            />
          </div>
        </div>
        <div className="flex justify-end gap-2 mt-4">
          <button
            onClick={() => {
              setEditModal(false);
              setEditing(null);
            }}
            className="px-3 py-1.5 rounded-lg text-sm border border-slate-200 text-slate-700 hover:bg-slate-50"
          >
            Cancel
          </button>
          <button
            onClick={handleEditRole}
            className="px-3 py-1.5 rounded-lg text-sm bg-primary-600 text-white hover:bg-primary-500"
          >
            Save Changes
          </button>
        </div>
      </Modal>

      {/* ── Delete Confirmation ── */}
      <ConfirmDialog
        open={deleteDialog}
        title="Delete Role"
        description={deleteTarget ? `Are you sure you want to delete "${deleteTarget.name}"? This action cannot be undone.` : ''}
        confirmLabel="Delete"
        onConfirm={handleDeleteRole}
        onClose={() => {
          setDeleteDialog(false);
          setDeleteTarget(null);
        }}
      />
    </Layout>
  );
};

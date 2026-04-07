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
import { ShieldCheck, Users, Key, Layers, ArrowLeft, Pencil, Trash2, Shield } from 'lucide-react';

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
  const [editModal, setEditModal] = useState(false);
  const [deleteDialog, setDeleteDialog] = useState(false);

  const [editing, setEditing] = useState<RoleRow | null>(null);
  const [selectedPermIds, setSelectedPermIds] = useState<number[]>([]);

  // Add role form
  const [isCreatingRole, setIsCreatingRole] = useState(false);
  const [newRoleName, setNewRoleName] = useState('');
  const [newRoleDesc, setNewRoleDesc] = useState('');
  const [newSelectedPerms, setNewSelectedPerms] = useState<number[]>([]);

  // Edit role form
  const [editName, setEditName] = useState('');
  const [editKey, setEditKey] = useState('');

  // Delete target
  const [deleteTarget, setDeleteTarget] = useState<RoleRow | null>(null);

  const { user, hasPermission } = useAuth();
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

  const handleCreateRole = async () => {
    if (!newRoleName.trim()) return;
    const key = newRoleName.trim().toUpperCase().replace(/\s+/g, '_');
    try {
      const res = await api.post('/roles', { name: newRoleName.trim(), key });
      const newRole = res.data;
      if (newSelectedPerms.length > 0) {
        await api.put(`/roles/${newRole.id}/permissions`, { permissionIds: newSelectedPerms });
      }
      showToast('Role created successfully');
      setNewRoleName('');
      setNewRoleDesc('');
      setNewSelectedPerms([]);
      setIsCreatingRole(false);
      fetchRoles();
      fetchStats();
    } catch {
      showToast('Failed to create role', 'error');
    }
  };

  const toggleCreatePerm = (id: number) => {
    setNewSelectedPerms(prev => prev.includes(id) ? prev.filter(p => p !== id) : [...prev, id]);
  };

  const setModulePerms = (module: string, assign: boolean) => {
    const ids = permissionsGrouped[module].map(p => p.id);
    if (assign) {
      setNewSelectedPerms(prev => Array.from(new Set([...prev, ...ids])));
    } else {
      setNewSelectedPerms(prev => prev.filter(id => !ids.includes(id)));
    }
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

  const canManagePermissions = (currentRole: string, targetRole: string): boolean => {
    if (!currentRole || !targetRole) return false;
    const cRole = currentRole.toUpperCase().replace(/_/g, '');
    const tRole = targetRole.toUpperCase().replace(/_/g, '');
    
    if (cRole === 'SUPERADMIN') {
      return tRole !== 'SUPERADMIN';
    }
    if (cRole === 'ADMIN') {
      return tRole === 'EMPLOYEE' || tRole === 'USER';
    }
    return false;
  };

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

  if (isCreatingRole) {
    return (
      <Layout>
        <div className="max-w-5xl mx-auto pb-12">
          {/* Header */}
          <div className="mb-6">
            <button
              onClick={() => setIsCreatingRole(false)}
              className="flex items-center gap-2 text-sm text-slate-500 hover:text-slate-800 transition mb-4"
            >
              <ArrowLeft className="w-4 h-4" />
              Back to Roles
            </button>
            <h2 className="text-2xl font-bold text-slate-900">Create New Role</h2>
            <p className="text-sm text-slate-500 mt-1">Configure role details and system permissions.</p>
          </div>

          <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden mb-6">
            <div className="p-6 border-b border-slate-100 bg-slate-50/50">
              <h3 className="text-base font-semibold text-slate-800 mb-1">Role Details</h3>
              <p className="text-xs text-slate-500 mb-4">Basic information for the system role.</p>
              
              <div className="grid gap-5 md:grid-cols-2">
                <div>
                  <label className="block text-sm font-semibold text-slate-700 mb-1.5">
                    Role Name <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    value={newRoleName}
                    onChange={(e) => setNewRoleName(e.target.value)}
                    placeholder="e.g. Area Manager"
                    className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 text-sm transition-all"
                  />
                </div>
                <div>
                  <label className="block text-sm font-semibold text-slate-700 mb-1.5">
                    Description <span className="text-slate-400 font-normal">(Optional)</span>
                  </label>
                  <input
                    type="text"
                    value={newRoleDesc}
                    onChange={(e) => setNewRoleDesc(e.target.value)}
                    placeholder="Brief details about what this role can do"
                    className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 text-sm transition-all"
                  />
                </div>
              </div>
            </div>

            <div className="p-6">
              <h3 className="text-base font-semibold text-slate-800 mb-1">Permissions Assignment</h3>
              <p className="text-xs text-slate-500 mb-6">Select the modules and exact actions this role can perform.</p>
              
              <div className="space-y-6">
                {Object.entries(permissionsGrouped).map(([module, perms]) => {
                  const moduleSelectedCount = perms.filter(p => newSelectedPerms.includes(p.id)).length;
                  return (
                    <div key={module} className="bg-slate-50/50 border border-slate-200 rounded-lg p-5">
                      <div className="flex items-center justify-between mb-4 pb-4 border-b border-slate-200">
                        <div>
                          <h4 className="font-semibold text-slate-800 capitalize flex items-center gap-2">
                            {module} Module
                            <span className="text-xs font-medium px-2 py-0.5 rounded-full bg-slate-200 text-slate-700">
                              {moduleSelectedCount} / {perms.length} selected
                            </span>
                          </h4>
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setModulePerms(module, true)}
                            className="text-xs font-medium text-blue-600 hover:text-blue-700 hover:bg-blue-50 px-3 py-1.5 rounded transition"
                          >
                            + Add All
                          </button>
                          <button
                            type="button"
                            onClick={() => setModulePerms(module, false)}
                            className="text-xs font-medium text-slate-600 hover:text-slate-800 hover:bg-slate-100 px-3 py-1.5 rounded transition"
                          >
                            Remove All
                          </button>
                        </div>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
                        {perms.map(p => (
                          <label
                            key={p.id}
                            className={`flex items-start p-3 border rounded-lg cursor-pointer transition-colors ${
                              newSelectedPerms.includes(p.id) 
                                ? 'bg-blue-50/50 border-blue-200' 
                                : 'bg-white border-slate-200 hover:border-blue-300'
                            }`}
                          >
                            <input
                              type="checkbox"
                              checked={newSelectedPerms.includes(p.id)}
                              onChange={() => toggleCreatePerm(p.id)}
                              className="mt-0.5 rounded border-slate-300 text-blue-600 focus:ring-blue-500 w-4 h-4 shrink-0"
                            />
                            <div className="ml-3">
                              <span className="block text-sm font-medium text-slate-800 mb-0.5">{p.key}</span>
                              <span className="block text-[10px] text-slate-500 leading-tight">{p.name !== p.key ? p.name : p.key}</span>
                            </div>
                          </label>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 sticky bottom-6 bg-white/80 backdrop-blur-sm p-4 rounded-xl border border-slate-200 shadow-sm">
            <button
              onClick={() => setIsCreatingRole(false)}
              className="px-6 py-2.5 text-sm font-semibold text-slate-700 border border-slate-300 rounded-lg hover:bg-slate-50 transition"
            >
              Cancel
            </button>
            <button
              onClick={handleCreateRole}
              className="px-8 py-2.5 text-sm font-semibold text-white bg-blue-600 rounded-lg hover:bg-blue-700 transition shadow-sm drop-shadow-sm"
            >
              Create Role
            </button>
          </div>
        </div>
      </Layout>
    );
  }

  return (
    <Layout>
      <div className="space-y-6">

        {/* ── KPI Cards ── */}
        <div className="grid grid-cols-4 gap-4">
          <KpiCard
            label="Total Roles"
            value={stats?.totalRoles ?? '–'}
            color="#6366f1"
            icon={<ShieldCheck size={24} />}
          />
          <KpiCard
            label="Total Users"
            value={stats?.totalUsers ?? '–'}
            color="#3b82f6"
            icon={<Users size={24} />}
          />
          <KpiCard
            label="Avg Permissions"
            value={stats?.avgPermissions ?? '–'}
            color="#f59e0b"
            icon={<Key size={24} />}
          />
          <KpiCard
            label="Total Permissions"
            value={stats?.totalPermissions ?? '–'}
            color="#10b981"
            icon={<Layers size={24} />}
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
              onClick={() => setIsCreatingRole(true)}
              className="px-4 py-2 rounded-lg text-sm font-medium bg-blue-600 text-white hover:bg-blue-700 transition-colors shadow-sm"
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
            <div className="flex items-center gap-2">
              {hasPermission('role.update') && (
                <button
                  onClick={() => openEditModal(row)}
                  className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-700 transition-colors"
                  title="Edit Role"
                >
                  <Pencil size={16} />
                </button>
              )}
              {hasPermission('role.update') && canManagePermissions(user?.role.key || '', row.key) && (
                <button
                  onClick={() => openPermissionsModal(row)}
                  className="p-1.5 rounded-lg text-blue-600 hover:bg-blue-50 transition-colors"
                  title="Manage Permissions"
                >
                  <Shield size={16} />
                </button>
              )}
              {hasPermission('role.delete') && (
                <button
                  onClick={() => openDeleteDialog(row)}
                  className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 transition-colors"
                  title="Delete Role"
                >
                  <Trash2 size={16} />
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
        <div className="max-h-96 overflow-y-auto space-y-5 px-1 pr-3">
          {Object.entries(permissionsGrouped).map(([module, perms]) => {
            const isAllSelected = perms.every(p => selectedPermIds.includes(p.id));
            const toggleModule = () => {
              const ids = perms.map(p => p.id);
              if (isAllSelected) {
                setSelectedPermIds(prev => prev.filter(id => !ids.includes(id)));
              } else {
                setSelectedPermIds(prev => Array.from(new Set([...prev, ...ids])));
              }
            };
            return (
              <div key={module} className="border border-slate-200 rounded-lg overflow-hidden">
                <div className="bg-slate-50 border-b border-slate-200 px-4 py-2.5 flex items-center justify-between">
                  <h3 className="text-xs font-semibold text-slate-700 uppercase">{module} Module</h3>
                  <button onClick={toggleModule} className="text-xs font-medium text-blue-600 hover:underline">
                    {isAllSelected ? "Deselect All" : "Select All"}
                  </button>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-0">
                  {perms.map((p) => (
                    <label
                      key={p.id}
                      className="flex items-center gap-3 text-sm text-slate-700 p-3 hover:bg-slate-50 cursor-pointer border-b border-r border-slate-100 last:border-b-0"
                    >
                      <input
                        type="checkbox"
                        checked={selectedPermIds.includes(p.id)}
                        onChange={() => togglePerm(p.id)}
                        className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                      />
                      {p.key}
                    </label>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
        <div className="flex justify-end gap-3 mt-6 pt-4 border-t border-slate-100">
          <button
            onClick={() => {
              setPermModal(false);
              setEditing(null);
            }}
            className="px-4 py-2 rounded-lg text-sm font-medium border border-slate-200 text-slate-700 hover:bg-slate-50"
          >
            Cancel
          </button>
          <button
            onClick={handleSavePermissions}
            className="px-4 py-2 rounded-lg text-sm font-medium bg-blue-600 text-white hover:bg-blue-700"
          >
            Save Permissions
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
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-1.5">Role Name</label>
            <input
              value={editName}
              onChange={(e) => setEditName(e.target.value)}
              className="w-full px-4 py-2.5 rounded-lg border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all bg-slate-50"
            />
          </div>
          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-1.5">Role Key</label>
            <input
              value={editKey}
              onChange={(e) => setEditKey(e.target.value)}
              className="w-full px-4 py-2.5 rounded-lg border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all bg-slate-50"
            />
          </div>
        </div>
        <div className="flex justify-end gap-3 mt-6 pt-5 border-t border-slate-100">
          <button
            onClick={() => {
              setEditModal(false);
              setEditing(null);
            }}
            className="px-4 py-2.5 rounded-lg text-sm font-semibold border border-slate-200 text-slate-600 hover:bg-slate-50"
          >
            Cancel
          </button>
          <button
            onClick={handleEditRole}
            className="px-4 py-2.5 rounded-lg text-sm font-semibold bg-blue-600 text-white hover:bg-blue-700"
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


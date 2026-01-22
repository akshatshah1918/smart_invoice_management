import React, { useEffect, useState } from 'react';
import { Layout } from '../../components/layout/Layout';
import { DataTable } from '../../components/ui/DataTable';
import { api } from '../../lib/api';
import { useAuth } from '../../context/AuthContext';
import { Modal } from '../../components/ui/Modal';
import { useToast } from '../../components/ui/ToastContext';

type UserRow = {
  id: number;
  email: string;
  name: string;
  role: { key: string };
  status: string;
};

export const UsersPage: React.FC = () => {
  const [rows, setRows] = useState<UserRow[]>([]);
  const [showArchived, setShowArchived] = useState(false);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(false);
  const [openModal, setOpenModal] = useState(false);
  const [editingUser, setEditingUser] = useState<UserRow | null>(null);
  const { hasPermission } = useAuth();
  const { showToast } = useToast();

  const fetchUsers = async () => {
    setLoading(true);
    try {
      const res = await api.get<UserRow[]>('/users', {
        params: {
          search,
          status: showArchived ? 'ARCHIVED' : 'ACTIVE'
        }
      });
      setRows(res.data);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchUsers();
  }, [search, showArchived]);

  const handleArchive = async (row: UserRow) => {
    await api.patch(`/users/${row.id}/archive`);
    showToast('User archived');
    fetchUsers();
  };

  const handleRestore = async (row: UserRow) => {
    await api.patch(`/users/${row.id}/restore`);
    showToast('User restored');
    fetchUsers();
  };

  const handleDelete = async (row: UserRow) => {
    await api.delete(`/users/${row.id}`);
    showToast('User deleted');
    fetchUsers();
  };

  const handleSave = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget;
    const formData = new FormData(form);
    const payload = {
      name: formData.get('name') as string,
      email: formData.get('email') as string,
      password: (formData.get('password') as string) || undefined,
      roleId: Number(formData.get('roleId') || 1)
    };
    if (editingUser) {
      await api.put(`/users/${editingUser.id}`, payload);
      showToast('User updated');
    } else {
      await api.post('/users', { ...payload, password: payload.password || 'Admin@123' });
      showToast('User created');
    }
    setOpenModal(false);
    setEditingUser(null);
    fetchUsers();
  };

  return (
    <Layout>
      <div className="flex items-center justify-between mb-4">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">Users</h2>
          <p className="text-xs text-slate-400">Manage application users and access.</p>
        </div>
        {hasPermission('user.create') && (
          <button
            onClick={() => {
              setEditingUser(null);
              setOpenModal(true);
            }}
            className="px-3 py-1.5 rounded-lg text-sm bg-primary-600 text-white shadow-sm hover:bg-primary-500"
          >
            + Add User
          </button>
        )}
      </div>

      {loading && <p className="text-xs text-slate-400 mb-2">Loading...</p>}

      <DataTable<UserRow>
        columns={[
          { key: 'email', header: 'Email' },
          { key: 'name', header: 'Name' },
          { key: 'role', header: 'Role', render: (row) => row.role.key },
          { key: 'status', header: 'Status' }
        ]}
        data={rows}
        showArchived={showArchived}
        onShowArchivedChange={setShowArchived}
        searchableFields={['email', 'name', 'status'] as any}
        onSearchChange={setSearch}
        actions={(row) => (
          <>
            {hasPermission('user.update') && (
              <button
                onClick={() => {
                  setEditingUser(row);
                  setOpenModal(true);
                }}
                className="px-2 py-1 text-xs rounded border border-slate-200 text-slate-700 hover:bg-slate-50"
              >
                Edit
              </button>
            )}
            {row.status === 'ACTIVE' && hasPermission('user.archive') && (
              <button
                onClick={() => handleArchive(row)}
                className="px-2 py-1 text-xs rounded border border-amber-200 text-amber-700 hover:bg-amber-50"
              >
                Archive
              </button>
            )}
            {row.status === 'ARCHIVED' && hasPermission('user.restore') && (
              <button
                onClick={() => handleRestore(row)}
                className="px-2 py-1 text-xs rounded border border-emerald-200 text-emerald-700 hover:bg-emerald-50"
              >
                Restore
              </button>
            )}
            {hasPermission('user.delete') && (
              <button
                onClick={() => handleDelete(row)}
                className="px-2 py-1 text-xs rounded border border-red-200 text-red-600 hover:bg-red-50"
              >
                Delete
              </button>
            )}
          </>
        )}
      />

      <Modal
        open={openModal}
        title={editingUser ? 'Edit User' : 'Add User'}
        onClose={() => {
          setOpenModal(false);
          setEditingUser(null);
        }}
      >
        <form onSubmit={handleSave} className="space-y-3">
          <div className="space-y-1">
            <label className="text-xs font-medium text-slate-600">Name</label>
            <input
              name="name"
              defaultValue={editingUser?.name}
              required
              className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-primary-100 focus:border-primary-400"
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-medium text-slate-600">Email</label>
            <input
              name="email"
              type="email"
              defaultValue={editingUser?.email}
              required
              className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-primary-100 focus:border-primary-400"
            />
          </div>
          {!editingUser && (
            <div className="space-y-1">
              <label className="text-xs font-medium text-slate-600">Password</label>
              <input
                name="password"
                type="password"
                placeholder="Leave blank for default"
                className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-primary-100 focus:border-primary-400"
              />
            </div>
          )}
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => {
                setOpenModal(false);
                setEditingUser(null);
              }}
              className="px-3 py-1.5 rounded-lg text-sm border border-slate-200 text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-3 py-1.5 rounded-lg text-sm bg-primary-600 text-white hover:bg-primary-500"
            >
              Save
            </button>
          </div>
        </form>
      </Modal>
    </Layout>
  );
};


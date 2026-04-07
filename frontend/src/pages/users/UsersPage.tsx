import React, { useEffect, useState, useCallback } from 'react';
import { Layout } from '../../components/layout/Layout';
import { DataTable } from '../../components/ui/DataTable';
import { KpiCard } from '../../components/ui/KpiCard';
import { Badge } from '../../components/ui/Badge';
import { api } from '../../lib/api';
import { useAuth } from '../../context/AuthContext';
import { Modal } from '../../components/ui/Modal';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { useToast } from '../../components/ui/ToastContext';
import { Users, UserCheck, ShieldCheck, Briefcase, Pencil, Trash2, Archive, RotateCcw } from 'lucide-react';

type UserRow = {
  id: number;
  email: string;
  name: string;
  role: { id: number; key: string };
  status: string;
};

type UserStats = {
  totalUsers: number;
  activeUsers: number;
  admins: number;
  employees: number;
};

type PaginatedResponse = {
  data: UserRow[];
  total: number;
  page: number;
  totalPages: number;
};

const ROLE_OPTIONS = [
  { value: 'EMPLOYEE', label: 'Employee', id: 3 },
  { value: 'ADMIN', label: 'Admin', id: 2 },
  { value: 'SUPER_ADMIN', label: 'Super Admin', id: 1 },
];

const roleBadgeVariant = (key: string) => {
  switch (key) {
    case 'SUPER_ADMIN': return 'purple' as const;
    case 'ADMIN': return 'blue' as const;
    case 'EMPLOYEE': return 'green' as const;
    default: return 'gray' as const;
  }
};

const statusBadgeVariant = (status: string) => {
  switch (status) {
    case 'ACTIVE': return 'green' as const;
    case 'ARCHIVED': return 'gray' as const;
    default: return 'red' as const;
  }
};

type FormData = {
  firstName: string;
  lastName: string;
  email: string;
  password: string;
  roleId: number;
  address1: string;
  address2: string;
  area: string;
  city: string;
  state: string;
  country: string;
  postalCode: string;
};

type FormErrors = Partial<Record<keyof FormData, string>>;

const EMPTY_FORM: FormData = {
  firstName: '',
  lastName: '',
  email: '',
  password: '',
  roleId: 3,
  address1: '',
  address2: '',
  area: '',
  city: '',
  state: '',
  country: '',
  postalCode: '',
};

const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const UsersPage: React.FC = () => {
  const [rows, setRows] = useState<UserRow[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [showArchived, setShowArchived] = useState(false);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(false);
  const [openModal, setOpenModal] = useState(false);
  const [editingUser, setEditingUser] = useState<UserRow | null>(null);
  const [stats, setStats] = useState<UserStats | null>(null);
  const [form, setForm] = useState<FormData>(EMPTY_FORM);
  const [errors, setErrors] = useState<FormErrors>({});
  const [touched, setTouched] = useState<Set<string>>(new Set());
  const [confirmConfig, setConfirmConfig] = useState<{ title: string; description: string; action: () => void } | null>(null);
  const { hasPermission } = useAuth();
  const { showToast } = useToast();

  // --- Data fetching (unchanged) ---
  const fetchStats = useCallback(async () => {
    try {
      const res = await api.get<UserStats>('/users/stats');
      setStats(res.data);
    } catch { /* silently ignore */ }
  }, []);

  const fetchUsers = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get<PaginatedResponse>('/users', {
        params: {
          search: search || undefined,
          status: showArchived ? 'ARCHIVED' : 'ACTIVE',
          page,
          limit,
        },
      });
      setRows(res.data.data);
      setTotal(res.data.total);
    } finally {
      setLoading(false);
    }
  }, [search, showArchived, page, limit]);

  useEffect(() => { fetchUsers(); }, [fetchUsers]);
  useEffect(() => { fetchStats(); }, [fetchStats]);
  useEffect(() => { setPage(1); }, [search, showArchived, limit]);

  const refreshAll = () => { fetchUsers(); fetchStats(); };

  // --- Actions ---
  const handleArchive = async (row: UserRow) => {
    setConfirmConfig({
      title: 'Archive User',
      description: 'Are you sure you want to archive this item?',
      action: async () => {
        await api.patch(`/users/${row.id}/archive`);
        showToast('User archived');
        refreshAll();
      }
    });
  };

  const handleRestore = async (row: UserRow) => {
    // Restore is generally non-destructive, but we keep it immediate
    await api.patch(`/users/${row.id}/restore`);
    showToast('User restored');
    refreshAll();
  };

  const handleDelete = async (row: UserRow) => {
    setConfirmConfig({
      title: 'Delete User',
      description: 'Are you sure you want to delete this item? This action cannot be undone.',
      action: async () => {
        await api.delete(`/users/${row.id}`);
        showToast('User deleted');
        refreshAll();
      }
    });
  };

  // --- Form helpers ---
  const splitName = (fullName: string) => {
    const parts = fullName.trim().split(/\s+/);
    return { firstName: parts[0] || '', lastName: parts.slice(1).join(' ') || '' };
  };

  const openAddModal = () => {
    setEditingUser(null);
    setForm(EMPTY_FORM);
    setErrors({});
    setTouched(new Set());
    setOpenModal(true);
  };

  const openEditModal = (row: UserRow) => {
    const { firstName, lastName } = splitName(row.name);
    const roleOption = ROLE_OPTIONS.find(r => r.value === row.role.key);
    setEditingUser(row);
    setForm({
      ...EMPTY_FORM,
      firstName,
      lastName,
      email: row.email,
      roleId: roleOption?.id ?? row.role.id,
    });
    setErrors({});
    setTouched(new Set());
    setOpenModal(true);
  };

  const closeModal = () => {
    setOpenModal(false);
    setEditingUser(null);
  };

  const validate = (data: FormData, isEdit: boolean): FormErrors => {
    const errs: FormErrors = {};
    if (!data.firstName.trim()) errs.firstName = 'First name is required';
    if (!data.lastName.trim()) errs.lastName = 'Last name is required';
    if (!data.email.trim()) errs.email = 'Email is required';
    else if (!emailRegex.test(data.email)) errs.email = 'Invalid email format';
    if (!isEdit && !data.password.trim()) errs.password = 'Password is required';
    else if (data.password && data.password.length < 6) errs.password = 'Min 6 characters';
    if (!data.roleId) errs.roleId = 'Role is required';
    return errs;
  };

  const updateField = (field: keyof FormData, value: string | number) => {
    const next = { ...form, [field]: value };
    setForm(next);
    setTouched(prev => new Set(prev).add(field));
    // Live validation
    const newErrors = validate(next, !!editingUser);
    setErrors(newErrors);
  };

  const isValid = Object.keys(validate(form, !!editingUser)).length === 0;

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const errs = validate(form, !!editingUser);
    if (Object.keys(errs).length > 0) {
      setErrors(errs);
      setTouched(new Set(Object.keys(errs)));
      return;
    }

    const payload = {
      name: `${form.firstName.trim()} ${form.lastName.trim()}`,
      email: form.email.trim(),
      password: form.password || undefined,
      roleId: form.roleId,
    };

    if (editingUser) {
      await api.put(`/users/${editingUser.id}`, payload);
      showToast('User updated');
    } else {
      await api.post('/users', { ...payload, password: payload.password || 'Admin@123' });
      showToast('User created');
    }
    closeModal();
    refreshAll();
  };

  // --- Field rendering helper ---
  const inputClasses = (field: keyof FormData) =>
    `w-full px-3 py-2 rounded-lg border text-sm focus:outline-none focus:ring-2 transition-colors ${touched.has(field) && errors[field]
      ? 'border-red-300 focus:ring-red-100 focus:border-red-400'
      : 'border-slate-200 focus:ring-primary-100 focus:border-primary-400'
    }`;

  const fieldError = (field: keyof FormData) =>
    touched.has(field) && errors[field] ? (
      <p className="text-xs text-red-500 mt-0.5">{errors[field]}</p>
    ) : null;

  return (
    <Layout>
      <div className="space-y-5">
        {/* KPI Analytics Cards */}
        <div className="grid grid-cols-4 gap-4">
          <KpiCard
            label="Total Users"
            value={stats?.totalUsers ?? '–'}
            color="#3b82f6"
            icon={<Users size={24} />}
          />
          <KpiCard
            label="Active Users"
            value={stats?.activeUsers ?? '–'}
            color="#22c55e"
            icon={<UserCheck size={24} />}
          />
          <KpiCard
            label="Admins"
            value={stats?.admins ?? '–'}
            color="#a855f7"
            icon={<ShieldCheck size={24} />}
          />
          <KpiCard
            label="Employees"
            value={stats?.employees ?? '–'}
            color="#f97316"
            icon={<Briefcase size={24} />}
          />
        </div>

        {/* Section Header */}
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-xl font-bold bg-gradient-to-r from-primary-600 to-violet-600 bg-clip-text text-transparent">
              Users Management
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">Manage application users, roles, and access control.</p>
          </div>
          {hasPermission('user.create') && (
            <button
              onClick={openAddModal}
              className="px-3 py-1.5 rounded-lg text-sm bg-primary-600 text-white shadow-sm hover:bg-primary-500"
            >
              + Add User
            </button>
          )}
        </div>

        {loading && <p className="text-xs text-slate-400">Loading...</p>}

        {/* Users Table with Pagination */}
        <DataTable<UserRow>
          columns={[
            { key: 'email', header: 'Email' },
            { key: 'name', header: 'Name' },
            {
              key: 'role',
              header: 'Role',
              render: (row) => (
                <Badge label={row.role.key} variant={roleBadgeVariant(row.role.key)} />
              ),
            },
            {
              key: 'status',
              header: 'Status',
              render: (row) => (
                <Badge label={row.status} variant={statusBadgeVariant(row.status)} />
              ),
            },
          ]}
          data={rows}
          total={total}
          page={page}
          pageSize={limit}
          onPageChange={setPage}
          onPageSizeChange={(size) => setLimit(size)}
          showArchived={showArchived}
          onShowArchivedChange={setShowArchived}
          searchableFields={['email', 'name', 'status'] as any}
          onSearchChange={setSearch}
          actions={(row) => (
            <div className="flex items-center gap-2">
              {hasPermission('user.update') && (
                <button
                  onClick={() => openEditModal(row)}
                  className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-700 transition-colors"
                  title="Edit User"
                >
                  <Pencil size={16} />
                </button>
              )}
              {row.status === 'ACTIVE' && hasPermission('user.archive') && (
                <button
                  onClick={() => handleArchive(row)}
                  className="p-1.5 rounded-lg text-amber-600 hover:bg-amber-50 transition-colors"
                  title="Archive User"
                >
                  <Archive size={16} />
                </button>
              )}
              {row.status === 'ARCHIVED' && hasPermission('user.restore') && (
                <button
                  onClick={() => handleRestore(row)}
                  className="p-1.5 rounded-lg text-emerald-600 hover:bg-emerald-50 transition-colors"
                  title="Restore User"
                >
                  <RotateCcw size={16} />
                </button>
              )}
              {hasPermission('user.delete') && (
                <button
                  onClick={() => handleDelete(row)}
                  className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 transition-colors"
                  title="Delete User"
                >
                  <Trash2 size={16} />
                </button>
              )}
            </div>
          )}
        />

        {/* ————— Structured Enterprise Form Modal ————— */}
        <Modal
          open={openModal}
          title={editingUser ? 'Edit User' : 'Add New User'}
          onClose={closeModal}
          size="lg"
        >
          <form onSubmit={handleSave} className="space-y-6">
            {/* ── Section: Basic Information ── */}
            <div>
              <div className="flex items-center gap-2 mb-4">
                <h3 className="text-sm font-semibold text-slate-700 uppercase tracking-wide">Basic Information</h3>
                <div className="flex-1 h-px bg-slate-200" />
              </div>

              <div className="grid grid-cols-2 gap-4">
                {/* Email */}
                <div className="col-span-2 sm:col-span-1">
                  <label className="text-xs font-medium text-slate-600">
                    Email <span className="text-red-400">*</span>
                  </label>
                  <input
                    type="email"
                    value={form.email}
                    onChange={(e) => updateField('email', e.target.value)}
                    placeholder="user@company.com"
                    className={inputClasses('email')}
                  />
                  {fieldError('email')}
                </div>

                {/* Password */}
                <div className="col-span-2 sm:col-span-1">
                  <label className="text-xs font-medium text-slate-600">
                    Password {!editingUser && <span className="text-red-400">*</span>}
                  </label>
                  <input
                    type="password"
                    value={form.password}
                    onChange={(e) => updateField('password', e.target.value)}
                    placeholder={editingUser ? 'Leave blank to keep current' : 'Min 6 characters'}
                    className={inputClasses('password')}
                  />
                  {fieldError('password')}
                </div>

                {/* First Name */}
                <div>
                  <label className="text-xs font-medium text-slate-600">
                    First Name <span className="text-red-400">*</span>
                  </label>
                  <input
                    type="text"
                    value={form.firstName}
                    onChange={(e) => updateField('firstName', e.target.value)}
                    placeholder="John"
                    className={inputClasses('firstName')}
                  />
                  {fieldError('firstName')}
                </div>

                {/* Last Name */}
                <div>
                  <label className="text-xs font-medium text-slate-600">
                    Last Name <span className="text-red-400">*</span>
                  </label>
                  <input
                    type="text"
                    value={form.lastName}
                    onChange={(e) => updateField('lastName', e.target.value)}
                    placeholder="Doe"
                    className={inputClasses('lastName')}
                  />
                  {fieldError('lastName')}
                </div>

                {/* Role */}
                <div className="col-span-2 sm:col-span-1">
                  <label className="text-xs font-medium text-slate-600">
                    Role <span className="text-red-400">*</span>
                  </label>
                  <select
                    value={form.roleId}
                    onChange={(e) => updateField('roleId', Number(e.target.value))}
                    className={inputClasses('roleId')}
                  >
                    {ROLE_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.id}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                  {fieldError('roleId')}
                </div>
              </div>
            </div>

            {/* ── Section: Address Details ── */}
            <div>
              <div className="flex items-center gap-2 mb-4">
                <h3 className="text-sm font-semibold text-slate-700 uppercase tracking-wide">Address Details</h3>
                <div className="flex-1 h-px bg-slate-200" />
              </div>

              <div className="grid grid-cols-2 gap-4">
                {/* Address Line 1 */}
                <div className="col-span-2">
                  <label className="text-xs font-medium text-slate-600">Address Line 1</label>
                  <input
                    type="text"
                    value={form.address1}
                    onChange={(e) => updateField('address1', e.target.value)}
                    placeholder="123 Main Street"
                    className={inputClasses('address1')}
                  />
                </div>

                {/* Address Line 2 */}
                <div className="col-span-2">
                  <label className="text-xs font-medium text-slate-600">
                    Address Line 2 <span className="text-slate-400 text-[10px]">(optional)</span>
                  </label>
                  <input
                    type="text"
                    value={form.address2}
                    onChange={(e) => updateField('address2', e.target.value)}
                    placeholder="Suite, Apt, Unit"
                    className={inputClasses('address2')}
                  />
                </div>

                {/* Area */}
                <div>
                  <label className="text-xs font-medium text-slate-600">Area</label>
                  <input
                    type="text"
                    value={form.area}
                    onChange={(e) => updateField('area', e.target.value)}
                    placeholder="Downtown"
                    className={inputClasses('area')}
                  />
                </div>

                {/* City */}
                <div>
                  <label className="text-xs font-medium text-slate-600">City</label>
                  <input
                    type="text"
                    value={form.city}
                    onChange={(e) => updateField('city', e.target.value)}
                    placeholder="Mumbai"
                    className={inputClasses('city')}
                  />
                </div>

                {/* State */}
                <div>
                  <label className="text-xs font-medium text-slate-600">State</label>
                  <input
                    type="text"
                    value={form.state}
                    onChange={(e) => updateField('state', e.target.value)}
                    placeholder="Maharashtra"
                    className={inputClasses('state')}
                  />
                </div>

                {/* Country */}
                <div>
                  <label className="text-xs font-medium text-slate-600">Country</label>
                  <input
                    type="text"
                    value={form.country}
                    onChange={(e) => updateField('country', e.target.value)}
                    placeholder="India"
                    className={inputClasses('country')}
                  />
                </div>

                {/* Postal Code */}
                <div>
                  <label className="text-xs font-medium text-slate-600">Postal Code</label>
                  <input
                    type="text"
                    value={form.postalCode}
                    onChange={(e) => updateField('postalCode', e.target.value)}
                    placeholder="400001"
                    className={inputClasses('postalCode')}
                  />
                </div>
              </div>
            </div>

            {/* ── Footer ── */}
            <div className="flex justify-end gap-2 pt-4 border-t border-slate-100">
              <button
                type="button"
                onClick={closeModal}
                className="px-4 py-2 rounded-lg text-sm border border-slate-200 text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={!isValid}
                className="px-4 py-2 rounded-lg text-sm bg-primary-600 text-white hover:bg-primary-500 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {editingUser ? 'Update User' : 'Create User'}
              </button>
            </div>
          </form>
        </Modal>

        {/* Confirmation Modal */}
        <ConfirmDialog
          open={!!confirmConfig}
          title={confirmConfig?.title || ''}
          description={confirmConfig?.description}
          onClose={() => setConfirmConfig(null)}
          onConfirm={() => {
            if (confirmConfig) confirmConfig.action();
            setConfirmConfig(null);
          }}
        />
      </div>
    </Layout>
  );
};



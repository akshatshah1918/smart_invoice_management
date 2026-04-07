import React, { useEffect, useState, useCallback, useMemo } from 'react';
import { Layout } from '../../components/layout/Layout';
import { DataTable } from '../../components/ui/DataTable';
import { KpiCard } from '../../components/ui/KpiCard';
import { Modal } from '../../components/ui/Modal';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { SearchableSelect } from '../../components/ui/SearchableSelect';
import { api } from '../../lib/api';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../components/ui/ToastContext';
import { Truck, CheckCircle, Archive, MapPin, Pencil, RotateCcw, Trash2 } from 'lucide-react';
import { Country, State, City } from 'country-state-city';

/* ───── Types ───── */

type SupplierRow = {
  id: number;
  name: string;
  email?: string;
  contact?: string;
  location?: string;
  createdAt: string;
  status: string;
};

type SupplierStats = {
  totalSuppliers: number;
  activeSuppliers: number;
  archivedSuppliers: number;
  totalLocations: number;
};

type PaginatedResponse = {
  data: SupplierRow[];
  total: number;
  page: number;
  totalPages: number;
};

type FormData = {
  name: string;
  email: string;
  phone: string;
  address1: string;
  address2: string;
  area: string;
  postalCode: string;
  country: string;
  state: string;
  city: string;
};

type FormErrors = Partial<Record<keyof FormData, string>>;

const EMPTY_FORM: FormData = {
  name: '',
  email: '',
  phone: '',
  address1: '',
  address2: '',
  area: '',
  postalCode: '',
  country: '',
  state: '',
  city: '',
};

/* ───── Helpers ───── */

/** Build location string from form parts for backend storage */
const buildLocation = (f: FormData): string => {
  const parts: string[] = [];
  if (f.address1) parts.push(f.address1);
  if (f.address2) parts.push(f.address2);
  if (f.area) parts.push(f.area);
  const cityName = f.city
    ? City.getCitiesOfState(f.country, f.state).find((c) => c.name === f.city)?.name ?? f.city
    : '';
  const stateName = f.state
    ? State.getStateByCodeAndCountry(f.state, f.country)?.name ?? f.state
    : '';
  const countryName = f.country
    ? Country.getCountryByCode(f.country)?.name ?? f.country
    : '';
  if (cityName) parts.push(cityName);
  if (f.postalCode) parts.push(f.postalCode);
  if (stateName) parts.push(stateName);
  if (countryName) parts.push(countryName);
  return parts.join(', ');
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

/* ───── Validation ───── */

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_RE = /^\+?[\d\s\-()]{6,20}$/;

const validate = (f: FormData): FormErrors => {
  const e: FormErrors = {};
  if (!f.name.trim()) e.name = 'Name is required';
  if (!f.email.trim()) e.email = 'Email is required';
  else if (!EMAIL_RE.test(f.email.trim())) e.email = 'Invalid email format';
  if (!f.phone.trim()) e.phone = 'Phone is required';
  else if (!PHONE_RE.test(f.phone.trim())) e.phone = 'Invalid phone number';
  if (!f.country) e.country = 'Country is required';
  if (!f.state) e.state = 'State is required';
  return e;
};

/* ───── Section Divider ───── */

const Section: React.FC<{ title: string; children: React.ReactNode }> = ({ title, children }) => (
  <div className="space-y-4">
    <div className="flex items-center gap-3">
      <h3 className="text-sm font-semibold text-slate-700 whitespace-nowrap">{title}</h3>
      <div className="flex-1 h-px bg-slate-200" />
    </div>
    {children}
  </div>
);

/* ───── Input Field ───── */

const Field: React.FC<{
  label: string;
  name: string;
  value: string;
  onChange: (v: string) => void;
  required?: boolean;
  error?: string;
  type?: string;
  placeholder?: string;
}> = ({ label, name, value, onChange, required, error, type = 'text', placeholder }) => (
  <div className="space-y-1">
    <label htmlFor={name} className="block text-xs font-medium text-slate-600">
      {label}
      {required && <span className="text-red-500 ml-0.5">*</span>}
    </label>
    <input
      id={name}
      type={type}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      className={`w-full px-3 py-2 rounded-lg border text-sm focus:outline-none focus:ring-2 focus:ring-primary-100 focus:border-primary-400 ${error ? 'border-red-300' : 'border-slate-200'
        }`}
    />
    {error && <p className="text-xs text-red-500">{error}</p>}
  </div>
);

/* ───── Component ───── */

export const SuppliersPage: React.FC = () => {
  const [rows, setRows] = useState<SupplierRow[]>([]);
  const [stats, setStats] = useState<SupplierStats | null>(null);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [showArchived, setShowArchived] = useState(false);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(false);
  const [openModal, setOpenModal] = useState(false);
  const [editing, setEditing] = useState<SupplierRow | null>(null);

  // Form state
  const [form, setForm] = useState<FormData>(EMPTY_FORM);
  const [errors, setErrors] = useState<FormErrors>({});
  const [touched, setTouched] = useState(false);
  const [confirmConfig, setConfirmConfig] = useState<{ title: string; description: string; action: () => void } | null>(null);

  const { hasPermission } = useAuth();
  const { showToast } = useToast();

  /* ── Geo options ── */

  const countryOptions = useMemo(
    () =>
      Country.getAllCountries().map((c) => ({
        label: c.name,
        value: c.isoCode,
      })),
    [],
  );

  const stateOptions = useMemo(
    () =>
      form.country
        ? State.getStatesOfCountry(form.country).map((s) => ({
          label: s.name,
          value: s.isoCode,
        }))
        : [],
    [form.country],
  );

  const cityOptions = useMemo(
    () =>
      form.country && form.state
        ? City.getCitiesOfState(form.country, form.state).map((c) => ({
          label: c.name,
          value: c.name,
        }))
        : [],
    [form.country, form.state],
  );

  /* ── Form helpers ── */

  const setField = useCallback(
    <K extends keyof FormData>(key: K, value: FormData[K]) => {
      setForm((prev) => {
        const next = { ...prev, [key]: value };
        // Cascade resets
        if (key === 'country') {
          next.state = '';
          next.city = '';
        }
        if (key === 'state') {
          next.city = '';
        }
        return next;
      });
    },
    [],
  );

  const resetForm = useCallback(() => {
    setForm(EMPTY_FORM);
    setErrors({});
    setTouched(false);
  }, []);

  /** Parse existing location string into best-guess form fields for editing */
  const parseLocationForEdit = useCallback((supplier: SupplierRow): FormData => {
    return {
      name: supplier.name ?? '',
      email: supplier.email ?? '',
      phone: supplier.contact ?? '',
      address1: '',
      address2: '',
      area: '',
      postalCode: '',
      country: '',
      state: '',
      city: supplier.location ?? '',
    };
  }, []);

  const openAdd = useCallback(() => {
    setEditing(null);
    resetForm();
    setOpenModal(true);
  }, [resetForm]);

  const openEdit = useCallback(
    (row: SupplierRow) => {
      setEditing(row);
      setForm(parseLocationForEdit(row));
      setErrors({});
      setTouched(false);
      setOpenModal(true);
    },
    [parseLocationForEdit],
  );

  const closeModal = useCallback(() => {
    setOpenModal(false);
    setEditing(null);
    resetForm();
  }, [resetForm]);

  /* ── Fetchers ── */

  const fetchStats = async () => {
    try {
      const res = await api.get<SupplierStats>('/suppliers/stats');
      setStats(res.data);
    } catch {
      /* silent */
    }
  };

  const fetchSuppliers = async () => {
    setLoading(true);
    try {
      const res = await api.get<PaginatedResponse>('/suppliers', {
        params: {
          search,
          status: showArchived ? 'ARCHIVED' : 'ACTIVE',
          page,
          limit: pageSize,
        },
      });
      setRows(res.data.data);
      setTotal(res.data.total);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchStats();
  }, []);

  useEffect(() => {
    fetchSuppliers();
  }, [search, showArchived, page, pageSize]);

  // Re-validate when form changes after first submit attempt
  useEffect(() => {
    if (touched) setErrors(validate(form));
  }, [form, touched]);

  /* ── CRUD Handlers ── */

  const handleArchive = async (row: SupplierRow) => {
    setConfirmConfig({
      title: 'Archive Supplier',
      description: 'Are you sure you want to archive this item?',
      action: async () => {
        await api.patch(`/suppliers/${row.id}/archive`);
        showToast('Supplier archived');
        fetchSuppliers();
        fetchStats();
      }
    });
  };

  const handleRestore = async (row: SupplierRow) => {
    await api.patch(`/suppliers/${row.id}/restore`);
    showToast('Supplier restored');
    fetchSuppliers();
    fetchStats();
  };

  const handleDelete = async (row: SupplierRow) => {
    setConfirmConfig({
      title: 'Delete Supplier',
      description: 'Are you sure you want to delete this item? This action cannot be undone.',
      action: async () => {
        await api.delete(`/suppliers/${row.id}`);
        showToast('Supplier deleted');
        fetchSuppliers();
        fetchStats();
      }
    });
  };

  const handleSave = async () => {
    setTouched(true);
    const errs = validate(form);
    setErrors(errs);
    if (Object.keys(errs).length > 0) return;

    const location = buildLocation(form);
    const payload = {
      name: form.name.trim(),
      email: form.email.trim(),
      contact: form.phone.trim(),
      location: location || null,
    };

    if (editing) {
      await api.put(`/suppliers/${editing.id}`, payload);
      showToast('Supplier updated');
    } else {
      await api.post('/suppliers', payload);
      showToast('Supplier created');
    }
    closeModal();
    fetchSuppliers();
    fetchStats();
  };

  const isValid = useMemo(() => Object.keys(validate(form)).length === 0, [form]);

  /* ── Render ── */

  return (
    <Layout>
      <div className="space-y-6">

        {/* ── KPI Cards ── */}
        <div className="grid grid-cols-4 gap-4">
          <KpiCard
            label="Total Suppliers"
            value={stats?.totalSuppliers ?? '–'}
            color="#6366f1"
            icon={<Truck size={24} />}
          />
          <KpiCard
            label="Active Suppliers"
            value={stats?.activeSuppliers ?? '–'}
            color="#22c55e"
            icon={<CheckCircle size={24} />}
          />
          <KpiCard
            label="Archived"
            value={stats?.archivedSuppliers ?? '–'}
            color="#f59e0b"
            icon={<Archive size={24} />}
          />
          <KpiCard
            label="Total Locations"
            value={stats?.totalLocations ?? '–'}
            color="#3b82f6"
            icon={<MapPin size={24} />}
          />
        </div>

        {/* ── Header / Toolbar ── */}
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">Suppliers</h2>
            <p className="text-xs text-slate-400">Manage supplier relationships.</p>
          </div>
          {hasPermission('supplier.create') && (
            <button
              onClick={openAdd}
              className="px-4 py-2 rounded-lg text-sm font-medium bg-primary-600 text-white hover:bg-primary-500 transition-colors shadow-sm"
            >
              + Add Supplier
            </button>
          )}
        </div>

        {/* ── Table ── */}
        {loading && <p className="text-xs text-slate-400">Loading...</p>}
        <DataTable<SupplierRow>
          columns={[
            { key: 'name', header: 'Name' },
            { key: 'email', header: 'Email' },
            { key: 'contact', header: 'Contact' },
            { key: 'location', header: 'Location' },
            {
              key: 'createdAt',
              header: 'Created',
              render: (row) => (
                <span className="text-xs text-slate-500">{formatDate(row.createdAt)}</span>
              ),
            },
          ]}
          data={rows}
          total={total}
          page={page}
          pageSize={pageSize}
          onPageChange={setPage}
          onPageSizeChange={(size) => {
            setPageSize(size);
            setPage(1);
          }}
          showArchived={showArchived}
          onShowArchivedChange={(v) => {
            setShowArchived(v);
            setPage(1);
          }}
          searchableFields={['name', 'email', 'contact', 'location'] as any}
          onSearchChange={(v) => {
            setSearch(v);
            setPage(1);
          }}
          actions={(row) => (
            <div className="flex items-center gap-2">
              {hasPermission('supplier.update') && (
                <button
                  onClick={() => openEdit(row)}
                  className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-700 transition-colors"
                  title="Edit Supplier"
                >
                  <Pencil size={16} />
                </button>
              )}
              {row.status === 'ACTIVE' && hasPermission('supplier.archive') && (
                <button
                  onClick={() => handleArchive(row)}
                  className="p-1.5 rounded-lg text-amber-600 hover:bg-amber-50 transition-colors"
                  title="Archive Supplier"
                >
                  <Archive size={16} />
                </button>
              )}
              {row.status === 'ARCHIVED' && hasPermission('supplier.restore') && (
                <button
                  onClick={() => handleRestore(row)}
                  className="p-1.5 rounded-lg text-emerald-600 hover:bg-emerald-50 transition-colors"
                  title="Restore Supplier"
                >
                  <RotateCcw size={16} />
                </button>
              )}
              {hasPermission('supplier.delete') && (
                <button
                  onClick={() => handleDelete(row)}
                  className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 transition-colors"
                  title="Delete Supplier"
                >
                  <Trash2 size={16} />
                </button>
              )}
            </div>
          )}
        />
      </div>

      {/* ═══════════════════════════════════════════════
          Professional Add / Edit Supplier Modal
         ═══════════════════════════════════════════════ */}
      <Modal
        open={openModal}
        title={editing ? '✏️ Edit Supplier' : '+ Add New Supplier'}
        subtitle={
          editing
            ? 'Update the supplier details below'
            : 'Fill in the details to create a new supplier'
        }
        headerClassName="rounded-t-xl bg-gradient-to-r from-emerald-600 to-green-500"
        size="lg"
        onClose={closeModal}
      >
        <div className="space-y-6">

          {/* ── Section 1: Basic Information ── */}
          <Section title="Basic Information">
            <Field
              label="Name"
              name="name"
              value={form.name}
              onChange={(v) => setField('name', v)}
              required
              error={touched ? errors.name : undefined}
              placeholder="Supplier full name"
            />
          </Section>

          {/* ── Section 2: Contact Information ── */}
          <Section title="Contact Information">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Field
                label="Email"
                name="email"
                type="email"
                value={form.email}
                onChange={(v) => setField('email', v)}
                required
                error={touched ? errors.email : undefined}
                placeholder="supplier@example.com"
              />
              <Field
                label="Phone"
                name="phone"
                value={form.phone}
                onChange={(v) => setField('phone', v)}
                required
                error={touched ? errors.phone : undefined}
                placeholder="+91 98765 43210"
              />
            </div>
          </Section>

          {/* ── Section 3: Address Details ── */}
          <Section title="Address Details">
            <div className="space-y-4">
              <Field
                label="Address Line 1"
                name="address1"
                value={form.address1}
                onChange={(v) => setField('address1', v)}
                placeholder="Street address, building, floor"
              />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Field
                  label="Address Line 2"
                  name="address2"
                  value={form.address2}
                  onChange={(v) => setField('address2', v)}
                  placeholder="Optional"
                />
                <Field
                  label="Area / Locality"
                  name="area"
                  value={form.area}
                  onChange={(v) => setField('area', v)}
                  placeholder="Locality or area"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Field
                  label="Postal Code"
                  name="postalCode"
                  value={form.postalCode}
                  onChange={(v) => setField('postalCode', v)}
                  placeholder="e.g. 400001"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <SearchableSelect
                  label="Country"
                  options={countryOptions}
                  value={form.country}
                  onChange={(v) => setField('country', v)}
                  placeholder="Search country..."
                  required
                  error={touched ? errors.country : undefined}
                />
                <SearchableSelect
                  label="State"
                  options={stateOptions}
                  value={form.state}
                  onChange={(v) => setField('state', v)}
                  placeholder={form.country ? 'Search state...' : 'Select country first'}
                  required
                  error={touched ? errors.state : undefined}
                  disabled={!form.country}
                />
                <SearchableSelect
                  label="City"
                  options={cityOptions}
                  value={form.city}
                  onChange={(v) => setField('city', v)}
                  placeholder={form.state ? 'Search city...' : 'Select state first'}
                  disabled={!form.state}
                />
              </div>
            </div>
          </Section>

          {/* ── Footer ── */}
          <div className="flex justify-end gap-3 pt-4 border-t border-slate-100">
            <button
              type="button"
              onClick={closeModal}
              className="px-4 py-2 rounded-lg text-sm font-medium border border-slate-200 text-slate-700 hover:bg-slate-50 transition-colors"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleSave}
              disabled={touched && !isValid}
              className="px-5 py-2 rounded-lg text-sm font-medium bg-emerald-600 text-white hover:bg-emerald-500 disabled:opacity-50 disabled:cursor-not-allowed transition-colors shadow-sm"
            >
              {editing ? 'Update Supplier' : 'Save Supplier'}
            </button>
          </div>
        </div>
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
    </Layout>
  );
};

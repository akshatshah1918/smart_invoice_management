import React, { useEffect, useState, useCallback, useMemo } from 'react';
import { Layout } from '../../components/layout/Layout';
import { DataTable } from '../../components/ui/DataTable';
import { KpiCard } from '../../components/ui/KpiCard';
import { Modal } from '../../components/ui/Modal';
import { Badge } from '../../components/ui/Badge';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { SearchableSelect } from '../../components/ui/SearchableSelect';
import { api } from '../../lib/api';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../components/ui/ToastContext';
import { Users, UserCheck, FileText, MapPin, Pencil, Archive, RotateCcw, Trash2 } from 'lucide-react';
import { Country, State, City } from 'country-state-city';

/* ───── Types ───── */

type BuyerRow = {
  id: number;
  name: string;
  email?: string;
  contact?: string;
  gstin?: string;
  location?: string;
  createdAt: string;
  status: string;
};

type BuyerStats = {
  totalBuyers: number;
  activeBuyers: number;
  gstRegistered: number;
  totalLocations: number;
};

type PaginatedResponse = {
  data: BuyerRow[];
  total: number;
  page: number;
  totalPages: number;
};

type FormData = {
  name: string;
  email: string;
  phone: string;
  gstin: string;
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
  gstin: '',
  address1: '',
  address2: '',
  area: '',
  postalCode: '',
  country: '',
  state: '',
  city: '',
};

/* ───── Helpers ───── */

const GSTIN_RE = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_RE = /^[+]?[\d\s\-()]{6,20}$/;

/** Generate a valid dummy GSTIN */
const generateGSTIN = (): string => {
  const stateCode = String(Math.floor(Math.random() * 37) + 1).padStart(2, '0');
  const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  const alphaNum = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ123456789';
  const pan =
    letters[Math.floor(Math.random() * 26)] +
    letters[Math.floor(Math.random() * 26)] +
    letters[Math.floor(Math.random() * 26)] +
    letters[Math.floor(Math.random() * 26)] +
    letters[Math.floor(Math.random() * 26)] +
    String(Math.floor(Math.random() * 10000)).padStart(4, '0') +
    letters[Math.floor(Math.random() * 26)];
  const entityCode = alphaNum[Math.floor(Math.random() * alphaNum.length)];
  const checkDigit = alphaNum[Math.floor(Math.random() * alphaNum.length)];
  return `${stateCode}${pan}${entityCode}Z${checkDigit}`;
};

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

const validate = (f: FormData): FormErrors => {
  const e: FormErrors = {};
  if (!f.name.trim()) e.name = 'Name is required';
  if (!f.email.trim()) e.email = 'Email is required';
  else if (!EMAIL_RE.test(f.email.trim())) e.email = 'Invalid email format';
  if (!f.phone.trim()) e.phone = 'Phone is required';
  else if (!PHONE_RE.test(f.phone.trim())) e.phone = 'Invalid phone number';
  if (f.gstin.trim() && !GSTIN_RE.test(f.gstin.trim())) e.gstin = 'Invalid GSTIN format';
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
  suffix?: React.ReactNode;
}> = ({ label, name, value, onChange, required, error, type = 'text', placeholder, suffix }) => (
  <div className="space-y-1">
    <label htmlFor={name} className="block text-xs font-medium text-slate-600">
      {label}
      {required && <span className="text-red-500 ml-0.5">*</span>}
    </label>
    <div className="flex gap-2">
      <input
        id={name}
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className={`w-full px-3 py-2 rounded-lg border text-sm focus:outline-none focus:ring-2 focus:ring-primary-100 focus:border-primary-400 ${error ? 'border-red-300' : 'border-slate-200'
          }`}
      />
      {suffix}
    </div>
    {error && <p className="text-xs text-red-500">{error}</p>}
  </div>
);

/* ───── Component ───── */

export const BuyersPage: React.FC = () => {
  const [rows, setRows] = useState<BuyerRow[]>([]);
  const [stats, setStats] = useState<BuyerStats | null>(null);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [showArchived, setShowArchived] = useState(false);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(false);
  const [openModal, setOpenModal] = useState(false);
  const [editing, setEditing] = useState<BuyerRow | null>(null);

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

  /** Parse existing buyer row into form fields for editing */
  const parseForEdit = useCallback((buyer: BuyerRow): FormData => {
    return {
      name: buyer.name ?? '',
      email: buyer.email ?? '',
      phone: buyer.contact ?? '',
      gstin: buyer.gstin ?? '',
      address1: '',
      address2: '',
      area: '',
      postalCode: '',
      country: '',
      state: '',
      city: buyer.location ?? '',
    };
  }, []);

  const openAdd = useCallback(() => {
    setEditing(null);
    resetForm();
    setOpenModal(true);
  }, [resetForm]);

  const openEdit = useCallback(
    (row: BuyerRow) => {
      setEditing(row);
      setForm(parseForEdit(row));
      setErrors({});
      setTouched(false);
      setOpenModal(true);
    },
    [parseForEdit],
  );

  const closeModal = useCallback(() => {
    setOpenModal(false);
    setEditing(null);
    resetForm();
  }, [resetForm]);

  /* ── Fetchers ── */

  const fetchStats = async () => {
    try {
      const res = await api.get<BuyerStats>('/buyers/stats');
      setStats(res.data);
    } catch {
      /* silent */
    }
  };

  const fetchBuyers = async () => {
    setLoading(true);
    try {
      const res = await api.get<PaginatedResponse>('/buyers', {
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
    fetchBuyers();
  }, [search, showArchived, page, pageSize]);

  // Re-validate when form changes after first submit attempt
  useEffect(() => {
    if (touched) setErrors(validate(form));
  }, [form, touched]);

  /* ── CRUD Handlers ── */

  const handleArchive = async (row: BuyerRow) => {
    setConfirmConfig({
      title: 'Archive Buyer',
      description: 'Are you sure you want to archive this item?',
      action: async () => {
        await api.patch(`/buyers/${row.id}/archive`);
        showToast('Buyer archived');
        fetchBuyers();
        fetchStats();
      }
    });
  };

  const handleRestore = async (row: BuyerRow) => {
    await api.patch(`/buyers/${row.id}/restore`);
    showToast('Buyer restored');
    fetchBuyers();
    fetchStats();
  };

  const handleDelete = async (row: BuyerRow) => {
    setConfirmConfig({
      title: 'Delete Buyer',
      description: 'Are you sure you want to delete this item? This action cannot be undone.',
      action: async () => {
        await api.delete(`/buyers/${row.id}`);
        showToast('Buyer deleted');
        fetchBuyers();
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
      gstin: form.gstin.trim() || null,
      location: location || null,
    };

    if (editing) {
      await api.put(`/buyers/${editing.id}`, payload);
      showToast('Buyer updated');
    } else {
      await api.post('/buyers', payload);
      showToast('Buyer created');
    }
    closeModal();
    fetchBuyers();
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
            label="Total Buyers"
            value={stats?.totalBuyers ?? '–'}
            color="#6366f1"
            icon={<Users size={24} />}
          />
          <KpiCard
            label="Active Buyers"
            value={stats?.activeBuyers ?? '–'}
            color="#22c55e"
            icon={<UserCheck size={24} />}
          />
          <KpiCard
            label="GST Registered"
            value={stats?.gstRegistered ?? '–'}
            color="#f59e0b"
            icon={<FileText size={24} />}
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
            <h2 className="text-lg font-semibold text-slate-900">Buyers</h2>
            <p className="text-xs text-slate-400">Manage buyers and customer accounts.</p>
          </div>
          {hasPermission('buyer.create') && (
            <button
              onClick={openAdd}
              className="px-4 py-2 rounded-lg text-sm font-medium bg-primary-600 text-white hover:bg-primary-500 transition-colors shadow-sm"
            >
              + Add Buyer
            </button>
          )}
        </div>

        {/* ── Table ── */}
        {loading && <p className="text-xs text-slate-400">Loading...</p>}
        <DataTable<BuyerRow>
          columns={[
            { 
              key: 'name', 
              header: 'Name',
              render: (row) => (
                <button
                  onClick={() => window.location.assign(`/buyers/${row.id}`)}
                  className="font-medium text-primary-600 hover:text-primary-700 hover:underline text-left"
                >
                  {row.name}
                </button>
              )
            },
            { key: 'email', header: 'Email' },
            { key: 'contact', header: 'Contact' },
            {
              key: 'gstin',
              header: 'GSTIN',
              render: (row) =>
                row.gstin ? (
                  <Badge label={row.gstin} variant="green" />
                ) : (
                  <span className="text-xs text-slate-400">—</span>
                ),
            },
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
          searchableFields={['name', 'email', 'contact', 'gstin', 'location'] as any}
          onSearchChange={(v) => {
            setSearch(v);
            setPage(1);
          }}
          actions={(row) => (
            <div className="flex items-center gap-2">
              {hasPermission('buyer.update') && (
                <button
                  onClick={() => openEdit(row)}
                  className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-700 transition-colors"
                  title="Edit Buyer"
                >
                  <Pencil size={16} />
                </button>
              )}
              {row.status === 'ACTIVE' && hasPermission('buyer.archive') && (
                <button
                  onClick={() => handleArchive(row)}
                  className="p-1.5 rounded-lg text-amber-600 hover:bg-amber-50 transition-colors"
                  title="Archive Buyer"
                >
                  <Archive size={16} />
                </button>
              )}
              {row.status === 'ARCHIVED' && hasPermission('buyer.restore') && (
                <button
                  onClick={() => handleRestore(row)}
                  className="p-1.5 rounded-lg text-emerald-600 hover:bg-emerald-50 transition-colors"
                  title="Restore Buyer"
                >
                  <RotateCcw size={16} />
                </button>
              )}
              {hasPermission('buyer.delete') && (
                <button
                  onClick={() => handleDelete(row)}
                  className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 transition-colors"
                  title="Delete Buyer"
                >
                  <Trash2 size={16} />
                </button>
              )}
            </div>
          )}
        />
      </div>

      {/* ═══════════════════════════════════════════════
          Professional Add / Edit Buyer Modal
         ═══════════════════════════════════════════════ */}
      <Modal
        open={openModal}
        title={editing ? '✏️ Edit Buyer' : '+ Add New Buyer'}
        subtitle={
          editing
            ? 'Update the buyer details below'
            : 'Fill in the details to create a new buyer'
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
              name="buyerName"
              value={form.name}
              onChange={(v) => setField('name', v)}
              required
              error={touched ? errors.name : undefined}
              placeholder="Buyer full name"
            />
            <Field
              label="GSTIN"
              name="gstin"
              value={form.gstin}
              onChange={(v) => setField('gstin', v.toUpperCase())}
              error={touched ? errors.gstin : undefined}
              placeholder="e.g. 22AAAAA0000A1Z5"
              suffix={
                <button
                  type="button"
                  onClick={() => setField('gstin', generateGSTIN())}
                  className="px-3 py-2 rounded-lg text-xs font-medium bg-slate-100 text-slate-700 hover:bg-slate-200 transition-colors whitespace-nowrap border border-slate-200"
                >
                  Generate
                </button>
              }
            />
          </Section>

          {/* ── Section 2: Contact Information ── */}
          <Section title="Contact Information">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Field
                label="Email"
                name="buyerEmail"
                type="email"
                value={form.email}
                onChange={(v) => setField('email', v)}
                required
                error={touched ? errors.email : undefined}
                placeholder="buyer@example.com"
              />
              <Field
                label="Phone"
                name="buyerPhone"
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
              {editing ? 'Update Buyer' : 'Save Buyer'}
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

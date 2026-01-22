import React, { useEffect, useState } from 'react';
import { Layout } from '../../components/layout/Layout';
import { DataTable } from '../../components/ui/DataTable';
import { api } from '../../lib/api';
import { useAuth } from '../../context/AuthContext';
import { Modal } from '../../components/ui/Modal';
import { useToast } from '../../components/ui/ToastContext';

type SupplierRow = {
  id: number;
  name: string;
  email?: string;
  contact?: string;
  location?: string;
  createdAt: string;
  status: string;
};

export const SuppliersPage: React.FC = () => {
  const [rows, setRows] = useState<SupplierRow[]>([]);
  const [showArchived, setShowArchived] = useState(false);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(false);
  const [openModal, setOpenModal] = useState(false);
  const [editing, setEditing] = useState<SupplierRow | null>(null);
  const { hasPermission } = useAuth();
  const { showToast } = useToast();

  const fetchSuppliers = async () => {
    setLoading(true);
    try {
      const res = await api.get<SupplierRow[]>('/suppliers', {
        params: { search, status: showArchived ? 'ARCHIVED' : 'ACTIVE' }
      });
      setRows(res.data);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSuppliers();
  }, [search, showArchived]);

  const handleArchive = async (row: SupplierRow) => {
    await api.patch(`/suppliers/${row.id}/archive`);
    showToast('Supplier archived');
    fetchSuppliers();
  };

  const handleRestore = async (row: SupplierRow) => {
    await api.patch(`/suppliers/${row.id}/restore`);
    showToast('Supplier restored');
    fetchSuppliers();
  };

  const handleDelete = async (row: SupplierRow) => {
    await api.delete(`/suppliers/${row.id}`);
    showToast('Supplier deleted');
    fetchSuppliers();
  };

  const handleSave = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const payload = {
      name: fd.get('name') as string,
      email: fd.get('email') as string | null,
      contact: fd.get('contact') as string | null,
      location: fd.get('location') as string | null
    };
    if (editing) {
      await api.put(`/suppliers/${editing.id}`, payload);
      showToast('Supplier updated');
    } else {
      await api.post('/suppliers', payload);
      showToast('Supplier created');
    }
    setOpenModal(false);
    setEditing(null);
    fetchSuppliers();
  };

  return (
    <Layout>
      <div className="flex items-center justify-between mb-4">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">Suppliers</h2>
          <p className="text-xs text-slate-400">Manage supplier relationships.</p>
        </div>
        {hasPermission('supplier.create') && (
          <button
            onClick={() => {
              setEditing(null);
              setOpenModal(true);
            }}
            className="px-3 py-1.5 rounded-lg text-sm bg-primary-600 text-white shadow-sm hover:bg-primary-500"
          >
            + Add Supplier
          </button>
        )}
      </div>
      {loading && <p className="text-xs text-slate-400 mb-2">Loading...</p>}
      <DataTable<SupplierRow>
        columns={[
          { key: 'name', header: 'Name' },
          { key: 'email', header: 'Email' },
          { key: 'contact', header: 'Contact' },
          { key: 'location', header: 'Location' },
          { key: 'createdAt', header: 'Created', render: (row) => new Date(row.createdAt).toLocaleDateString() }
        ]}
        data={rows}
        showArchived={showArchived}
        onShowArchivedChange={setShowArchived}
        searchableFields={['name', 'email', 'contact', 'location'] as any}
        onSearchChange={setSearch}
        actions={(row) => (
          <>
            {hasPermission('supplier.update') && (
              <button
                onClick={() => {
                  setEditing(row);
                  setOpenModal(true);
                }}
                className="px-2 py-1 text-xs rounded border border-slate-200 text-slate-700 hover:bg-slate-50"
              >
                Edit
              </button>
            )}
            {row.status === 'ACTIVE' && hasPermission('supplier.archive') && (
              <button
                onClick={() => handleArchive(row)}
                className="px-2 py-1 text-xs rounded border border-amber-200 text-amber-700 hover:bg-amber-50"
              >
                Archive
              </button>
            )}
            {row.status === 'ARCHIVED' && hasPermission('supplier.restore') && (
              <button
                onClick={() => handleRestore(row)}
                className="px-2 py-1 text-xs rounded border border-emerald-200 text-emerald-700 hover:bg-emerald-50"
              >
                Restore
              </button>
            )}
            {hasPermission('supplier.delete') && (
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
        title={editing ? 'Edit Supplier' : 'Add Supplier'}
        onClose={() => {
          setOpenModal(false);
          setEditing(null);
        }}
      >
        <form onSubmit={handleSave} className="space-y-3">
          <div className="space-y-1">
            <label className="text-xs font-medium text-slate-600">Name</label>
            <input
              name="name"
              defaultValue={editing?.name}
              required
              className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-primary-100 focus:border-primary-400"
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-medium text-slate-600">Email</label>
            <input
              name="email"
              type="email"
              defaultValue={editing?.email}
              className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-primary-100 focus:border-primary-400"
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-medium text-slate-600">Contact</label>
            <input
              name="contact"
              defaultValue={editing?.contact}
              className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-primary-100 focus:border-primary-400"
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-medium text-slate-600">Location</label>
            <input
              name="location"
              defaultValue={editing?.location}
              className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-primary-100 focus:border-primary-400"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => {
                setOpenModal(false);
                setEditing(null);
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


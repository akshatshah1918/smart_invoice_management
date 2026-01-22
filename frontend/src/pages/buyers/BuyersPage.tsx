import React, { useEffect, useState } from 'react';
import { Layout } from '../../components/layout/Layout';
import { DataTable } from '../../components/ui/DataTable';
import { api } from '../../lib/api';
import { useAuth } from '../../context/AuthContext';
import { Modal } from '../../components/ui/Modal';
import { useToast } from '../../components/ui/ToastContext';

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

export const BuyersPage: React.FC = () => {
  const [rows, setRows] = useState<BuyerRow[]>([]);
  const [showArchived, setShowArchived] = useState(false);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(false);
  const [openModal, setOpenModal] = useState(false);
  const [editing, setEditing] = useState<BuyerRow | null>(null);
  const { hasPermission } = useAuth();
  const { showToast } = useToast();

  const fetchBuyers = async () => {
    setLoading(true);
    try {
      const res = await api.get<BuyerRow[]>('/buyers', {
        params: { search, status: showArchived ? 'ARCHIVED' : 'ACTIVE' }
      });
      setRows(res.data);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchBuyers();
  }, [search, showArchived]);

  const handleArchive = async (row: BuyerRow) => {
    await api.patch(`/buyers/${row.id}/archive`);
    showToast('Buyer archived');
    fetchBuyers();
  };

  const handleRestore = async (row: BuyerRow) => {
    await api.patch(`/buyers/${row.id}/restore`);
    showToast('Buyer restored');
    fetchBuyers();
  };

  const handleDelete = async (row: BuyerRow) => {
    await api.delete(`/buyers/${row.id}`);
    showToast('Buyer deleted');
    fetchBuyers();
  };

  const handleSave = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget;
    const fd = new FormData(form);
    const payload = {
      name: fd.get('name') as string,
      email: fd.get('email') as string | null,
      contact: fd.get('contact') as string | null,
      gstin: fd.get('gstin') as string | null,
      location: fd.get('location') as string | null
    };
    if (editing) {
      await api.put(`/buyers/${editing.id}`, payload);
      showToast('Buyer updated');
    } else {
      await api.post('/buyers', payload);
      showToast('Buyer created');
    }
    setOpenModal(false);
    setEditing(null);
    fetchBuyers();
  };

  return (
    <Layout>
      <div className="flex items-center justify-between mb-4">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">Buyers</h2>
          <p className="text-xs text-slate-400">Manage buyers and customer accounts.</p>
        </div>
        {hasPermission('buyer.create') && (
          <button
            onClick={() => {
              setEditing(null);
              setOpenModal(true);
            }}
            className="px-3 py-1.5 rounded-lg text-sm bg-primary-600 text-white shadow-sm hover:bg-primary-500"
          >
            + Add Buyer
          </button>
        )}
      </div>
      {loading && <p className="text-xs text-slate-400 mb-2">Loading...</p>}
      <DataTable<BuyerRow>
        columns={[
          { key: 'name', header: 'Name' },
          { key: 'email', header: 'Email' },
          { key: 'contact', header: 'Contact' },
          { key: 'gstin', header: 'GSTIN' },
          { key: 'location', header: 'Location' },
          { key: 'createdAt', header: 'Created', render: (row) => new Date(row.createdAt).toLocaleDateString() }
        ]}
        data={rows}
        showArchived={showArchived}
        onShowArchivedChange={setShowArchived}
        searchableFields={['name', 'email', 'contact', 'gstin', 'location'] as any}
        onSearchChange={setSearch}
        actions={(row) => (
          <>
            {hasPermission('buyer.update') && (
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
            {row.status === 'ACTIVE' && hasPermission('buyer.archive') && (
              <button
                onClick={() => handleArchive(row)}
                className="px-2 py-1 text-xs rounded border border-amber-200 text-amber-700 hover:bg-amber-50"
              >
                Archive
              </button>
            )}
            {row.status === 'ARCHIVED' && hasPermission('buyer.restore') && (
              <button
                onClick={() => handleRestore(row)}
                className="px-2 py-1 text-xs rounded border border-emerald-200 text-emerald-700 hover:bg-emerald-50"
              >
                Restore
              </button>
            )}
            {hasPermission('buyer.delete') && (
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
        title={editing ? 'Edit Buyer' : 'Add Buyer'}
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
            <label className="text-xs font-medium text-slate-600">GSTIN</label>
            <input
              name="gstin"
              defaultValue={editing?.gstin}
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


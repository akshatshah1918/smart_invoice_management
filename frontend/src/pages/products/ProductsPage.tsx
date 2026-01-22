import React, { useEffect, useState } from 'react';
import { Layout } from '../../components/layout/Layout';
import { DataTable } from '../../components/ui/DataTable';
import { api } from '../../lib/api';
import { useAuth } from '../../context/AuthContext';
import { Modal } from '../../components/ui/Modal';
import { useToast } from '../../components/ui/ToastContext';

type ProductRow = {
  id: number;
  sku: string;
  name: string;
  category?: string;
  supplier?: { name: string | null } | null;
  price: number;
  stock: number;
  hsnSac?: string;
  status: string;
};

export const ProductsPage: React.FC = () => {
  const [rows, setRows] = useState<ProductRow[]>([]);
  const [showArchived, setShowArchived] = useState(false);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(false);
  const [openModal, setOpenModal] = useState(false);
  const [editing, setEditing] = useState<ProductRow | null>(null);
  const { hasPermission } = useAuth();
  const { showToast } = useToast();

  const fetchProducts = async () => {
    setLoading(true);
    try {
      const res = await api.get<ProductRow[]>('/products', {
        params: { search, status: showArchived ? 'ARCHIVED' : 'ACTIVE' }
      });
      setRows(res.data);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchProducts();
  }, [search, showArchived]);

  const handleArchive = async (row: ProductRow) => {
    await api.patch(`/products/${row.id}/archive`);
    showToast('Product archived');
    fetchProducts();
  };

  const handleRestore = async (row: ProductRow) => {
    await api.patch(`/products/${row.id}/restore`);
    showToast('Product restored');
    fetchProducts();
  };

  const handleDelete = async (row: ProductRow) => {
    await api.delete(`/products/${row.id}`);
    showToast('Product deleted');
    fetchProducts();
  };

  const handleSave = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const payload = {
      sku: fd.get('sku') as string,
      name: fd.get('name') as string,
      category: fd.get('category') as string | null,
      price: Number(fd.get('price') || 0),
      stock: Number(fd.get('stock') || 0),
      hsnSac: fd.get('hsnSac') as string | null
    };
    if (editing) {
      await api.put(`/products/${editing.id}`, payload);
      showToast('Product updated');
    } else {
      await api.post('/products', payload);
      showToast('Product created');
    }
    setOpenModal(false);
    setEditing(null);
    fetchProducts();
  };

  return (
    <Layout>
      <div className="flex items-center justify-between mb-4">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">Products</h2>
          <p className="text-xs text-slate-400">Manage product catalog and stock.</p>
        </div>
        {hasPermission('product.create') && (
          <button
            onClick={() => {
              setEditing(null);
              setOpenModal(true);
            }}
            className="px-3 py-1.5 rounded-lg text-sm bg-primary-600 text-white shadow-sm hover:bg-primary-500"
          >
            + Add Product
          </button>
        )}
      </div>
      {loading && <p className="text-xs text-slate-400 mb-2">Loading...</p>}
      <DataTable<ProductRow>
        columns={[
          { key: 'sku', header: 'SKU' },
          { key: 'name', header: 'Product Name' },
          { key: 'category', header: 'Category' },
          { key: 'supplier', header: 'Supplier', render: (row) => row.supplier?.name ?? '—' },
          { key: 'price', header: 'Price', render: (row) => row.price.toFixed(2) },
          { key: 'stock', header: 'Stock' },
          { key: 'hsnSac', header: 'HSN/SAC' }
        ]}
        data={rows}
        showArchived={showArchived}
        onShowArchivedChange={setShowArchived}
        searchableFields={['sku', 'name', 'category'] as any}
        onSearchChange={setSearch}
        actions={(row) => (
          <>
            {hasPermission('product.update') && (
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
            {row.status === 'ACTIVE' && hasPermission('product.archive') && (
              <button
                onClick={() => handleArchive(row)}
                className="px-2 py-1 text-xs rounded border border-amber-200 text-amber-700 hover:bg-amber-50"
              >
                Archive
              </button>
            )}
            {row.status === 'ARCHIVED' && hasPermission('product.restore') && (
              <button
                onClick={() => handleRestore(row)}
                className="px-2 py-1 text-xs rounded border border-emerald-200 text-emerald-700 hover:bg-emerald-50"
              >
                Restore
              </button>
            )}
            {hasPermission('product.delete') && (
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
        title={editing ? 'Edit Product' : 'Add Product'}
        onClose={() => {
          setOpenModal(false);
          setEditing(null);
        }}
      >
        <form onSubmit={handleSave} className="space-y-3">
          <div className="space-y-1">
            <label className="text-xs font-medium text-slate-600">SKU</label>
            <input
              name="sku"
              defaultValue={editing?.sku}
              required
              className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-primary-100 focus:border-primary-400"
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-medium text-slate-600">Product Name</label>
            <input
              name="name"
              defaultValue={editing?.name}
              required
              className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-primary-100 focus:border-primary-400"
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-medium text-slate-600">Category</label>
            <input
              name="category"
              defaultValue={editing?.category}
              className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-primary-100 focus:border-primary-400"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs font-medium text-slate-600">Price</label>
              <input
                name="price"
                type="number"
                step="0.01"
                defaultValue={editing?.price}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-primary-100 focus:border-primary-400"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium text-slate-600">Stock</label>
              <input
                name="stock"
                type="number"
                defaultValue={editing?.stock}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-primary-100 focus:border-primary-400"
              />
            </div>
          </div>
          <div className="space-y-1">
            <label className="text-xs font-medium text-slate-600">HSN/SAC</label>
            <input
              name="hsnSac"
              defaultValue={editing?.hsnSac}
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


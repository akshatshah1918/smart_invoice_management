import React, { useEffect, useState, useMemo } from 'react';
import { Layout } from '../../components/layout/Layout';
import { api } from '../../lib/api';
import { useToast } from '../../components/ui/ToastContext';
import { Search, Plus, Edit2, Trash2, X } from 'lucide-react';

type Permission = { id: number; name: string; key: string };

export const PermissionsPage: React.FC = () => {
  const [grouped, setGrouped] = useState<Record<string, Permission[]>>({});
  const [search, setSearch] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [formData, setFormData] = useState({ name: '', description: '' });
  const { showToast } = useToast();

  const load = async () => {
    try {
      const res = await api.get<Record<string, Permission[]>>('/permissions');
      setGrouped(res.data);
    } catch (err) {
      showToast('Failed to load permissions', 'error');
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleOpenModal = (p?: Permission) => {
    if (p) {
      setEditingId(p.id);
      setFormData({ name: p.key, description: p.name !== p.key ? p.name : '' });
    } else {
      setEditingId(null);
      setFormData({ name: '', description: '' });
    }
    setIsModalOpen(true);
  };

  const handleCloseModal = () => {
    setIsModalOpen(false);
    setEditingId(null);
    setFormData({ name: '', description: '' });
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.name) return;

    // Map UI "name" to API "key", and UI "description" to API "name"
    const payload = {
      key: formData.name,
      name: formData.description || formData.name,
    };

    try {
      if (editingId) {
        await api.put(`/permissions/${editingId}`, payload);
        showToast('Permission updated successfully');
      } else {
        await api.post('/permissions', payload);
        showToast('Permission created successfully');
      }
      handleCloseModal();
      load();
    } catch (err: any) {
      showToast(err.response?.data?.message || 'Failed to save permission', 'error');
    }
  };

  const handleDelete = async (id: number) => {
    if (!window.confirm('Are you sure you want to delete this permission?')) return;
    try {
      await api.delete(`/permissions/${id}`);
      showToast('Permission deleted successfully');
      load();
    } catch (err: any) {
      showToast(err.response?.data?.message || 'Failed to delete permission', 'error');
    }
  };

  const filteredGrouped = useMemo(() => {
    if (!search.trim()) return grouped;
    const lowerSearch = search.toLowerCase();

    const result: Record<string, Permission[]> = {};
    Object.entries(grouped).forEach(([module, permissions]) => {
      const filtered = permissions.filter(
        (p) =>
          p.key.toLowerCase().includes(lowerSearch) ||
          p.name.toLowerCase().includes(lowerSearch)
      );
      if (filtered.length > 0) {
        result[module] = filtered;
      }
    });
    return result;
  }, [grouped, search]);

  return (
    <Layout>
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Permissions Management</h2>
          <p className="text-sm text-slate-500 mt-1">Manage system permissions by module</p>
        </div>
        <button
          onClick={() => handleOpenModal()}
          className="flex items-center gap-2 bg-indigo-600 text-white px-4 py-2 rounded-lg hover:bg-indigo-700 transition"
        >
          <Plus className="w-4 h-4" />
          <span className="text-sm font-medium">Add Permission</span>
        </button>
      </div>

      <div className="mb-6 relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
        <input
          type="text"
          placeholder="Search by key, name, or description..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="w-full pl-9 pr-4 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500 bg-white shadow-sm text-sm"
        />
      </div>

      <div className="space-y-6">
        {Object.entries(filteredGrouped).map(([module, permissions]) => (
          <div key={module} className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 bg-slate-50">
              <h3 className="text-sm font-bold text-slate-800 capitalize">{module} Module</h3>
              <p className="text-xs text-slate-500 mt-0.5">{permissions.length} validation rule{permissions.length !== 1 ? 's' : ''}</p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm whitespace-nowrap">
                <thead className="bg-white border-b border-slate-100 text-slate-500">
                  <tr>
                    <th className="px-6 py-3 font-medium">Permission Key</th>
                    <th className="px-6 py-3 font-medium">Name</th>
                    <th className="px-6 py-3 font-medium">Description</th>
                    <th className="px-6 py-3 font-medium text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {permissions.map((p) => (
                    <tr key={p.id} className="hover:bg-slate-50 transition-colors">
                      <td className="px-6 py-3">
                        <span className="inline-flex py-1 px-2.5 text-xs font-semibold bg-indigo-50 border border-indigo-100 text-indigo-600 rounded-md">
                          {p.key}
                        </span>
                      </td>
                      <td className="px-6 py-3 font-medium text-slate-700">{p.key}</td>
                      <td className="px-6 py-3 text-slate-500">{p.name !== p.key ? p.name : '-'}</td>
                      <td className="px-6 py-3">
                        <div className="flex items-center justify-end gap-2">
                          <button
                            onClick={() => handleOpenModal(p)}
                            className="p-1.5 text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-md transition-colors"
                          >
                            <Edit2 className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => handleDelete(p.id)}
                            className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-md transition-colors"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ))}
        {Object.keys(filteredGrouped).length === 0 && (
          <div className="text-center py-12 bg-white rounded-xl border border-slate-200">
            <p className="text-slate-500 text-sm">No permissions found matching "{search}"</p>
          </div>
        )}
      </div>

      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm">
          <div className="bg-white rounded-xl shadow-2xl w-full max-w-lg overflow-hidden animate-in fade-in zoom-in-95 duration-200 border border-slate-200">
            <div className="bg-gradient-to-r from-purple-600 to-blue-600 px-6 py-5 flex items-start justify-between relative overflow-hidden">
              <div className="absolute inset-0 bg-white/10 opacity-20 pointer-events-none" style={{ backgroundImage: 'radial-gradient(circle at 2px 2px, white 2px, transparent 0)', backgroundSize: '16px 16px' }}></div>
              <div className="relative z-10 text-white">
                <h3 className="text-xl font-bold flex items-center gap-2">
                  <Plus className="w-5 h-5 text-white/80" />
                  {editingId ? 'Edit Permission' : 'Add Permission'}
                </h3>
                <p className="text-sm text-purple-100 mt-1">
                  {editingId ? 'Update existing system permission details' : 'Create a new system permission'}
                </p>
              </div>
              <button
                onClick={handleCloseModal}
                className="relative z-10 text-white/70 hover:text-white transition-colors bg-white/10 hover:bg-white/20 p-1.5 rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSave} className="p-6">
              <div className="space-y-5">
                <div>
                  <label className="block text-sm font-semibold text-slate-700 mb-1.5 flex items-center gap-2">
                    Permission Key
                    <span className="text-[10px] uppercase font-bold tracking-wider px-1.5 py-0.5 text-red-600 rounded">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    placeholder="e.g., module.action (e.g., user.create)"
                    className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 text-sm transition-all"
                  />
                  <p className="text-xs text-slate-500 mt-1.5 flex items-center gap-1.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-blue-500 inline-block"></span>
                    Format Explanation: Define module and action separated by a dot.
                  </p>
                </div>
                <div>
                  <label className="block text-sm font-semibold text-slate-700 mb-1.5 flex items-center gap-2">
                    Name
                    <span className="text-[10px] uppercase font-bold tracking-wider px-1.5 py-0.5 text-red-600 rounded">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={formData.description}
                    onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                    placeholder="Human-readable name (e.g. Create User)"
                    className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 text-sm transition-all"
                  />
                </div>
                <div>
                  <label className="block text-sm font-semibold text-slate-700 mb-1.5 flex items-center gap-2">
                    Description
                    <span className="text-[10px] uppercase font-bold tracking-wider px-1.5 py-0.5 bg-slate-100 text-slate-500 rounded">Optional</span>
                  </label>
                  <textarea
                    placeholder="Additional context or details about this permission..."
                    className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 text-sm transition-all min-h-[90px] resize-y"
                  />
                </div>
              </div>
              <div className="mt-8 flex justify-end gap-3 pt-5 border-t border-slate-100">
                <button
                  type="button"
                  onClick={handleCloseModal}
                  className="px-5 py-2.5 text-sm font-semibold text-slate-600 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2.5 text-sm font-semibold text-white bg-gradient-to-r from-purple-600 to-blue-600 rounded-lg hover:from-purple-700 hover:to-blue-700 transition-colors shadow-sm shadow-blue-500/20"
                >
                  {editingId ? 'Save Changes' : 'Create Permission'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </Layout>
  );
};

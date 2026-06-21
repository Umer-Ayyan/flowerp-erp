'use client';

import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api, getErrorMessage } from '@/lib/api';
import toast from 'react-hot-toast';
import { PageHeader } from '@/components/ui/PageHeader';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { Plus, Pencil, Trash2 } from 'lucide-react';

interface Discount {
  id: string;
  name: string;
  type: 'percentage' | 'fixed';
  value: number;
  min_order_amount?: number;
  valid_from?: string;
  valid_until?: string;
  is_active: boolean;
}

const defaultForm = {
  name: '',
  type: 'percentage' as 'percentage' | 'fixed',
  value: '',
  min_order_amount: '',
  valid_from: '',
  valid_until: '',
};

export default function POSDiscountsPage() {
  const qc = useQueryClient();
  const [modal, setModal] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState(defaultForm);

  const { data: discounts = [], isLoading } = useQuery<Discount[]>({
    queryKey: ['pos-discounts'],
    queryFn: () => api.get('/pos/discounts').then(r => r.data?.items || r.data),
  });

  const saveMut = useMutation({
    mutationFn: (payload: any) => editingId
      ? api.put(`/pos/discounts/${editingId}`, payload).then(r => r.data)
      : api.post('/pos/discounts', payload).then(r => r.data),
    onSuccess: () => {
      toast.success(editingId ? 'Discount updated!' : 'Discount created!');
      setModal(false); setForm(defaultForm); setEditingId(null);
      qc.invalidateQueries({ queryKey: ['pos-discounts'] });
    },
    onError: (e: any) => toast.error(getErrorMessage(e)),
  });

  const deleteMut = useMutation({
    mutationFn: (id: string) => api.delete(`/pos/discounts/${id}`).then(r => r.data),
    onSuccess: () => { toast.success('Deleted!'); qc.invalidateQueries({ queryKey: ['pos-discounts'] }); },
    onError: (e: any) => toast.error(getErrorMessage(e)),
  });

  const toggleMut = useMutation({
    mutationFn: ({ id, is_active }: { id: string; is_active: boolean }) =>
      api.put(`/pos/discounts/${id}`, { is_active }).then(r => r.data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['pos-discounts'] }),
    onError: (e: any) => toast.error(getErrorMessage(e)),
  });

  const openEdit = (d: Discount) => {
    setEditingId(d.id);
    setForm({
      name: d.name,
      type: d.type,
      value: d.value.toString(),
      min_order_amount: d.min_order_amount?.toString() || '',
      valid_from: d.valid_from || '',
      valid_until: d.valid_until || '',
    });
    setModal(true);
  };

  const handleSave = () => {
    saveMut.mutate({
      name: form.name,
      type: form.type,
      value: parseFloat(form.value) || 0,
      min_order_amount: form.min_order_amount ? parseFloat(form.min_order_amount) : undefined,
      valid_from: form.valid_from || undefined,
      valid_until: form.valid_until || undefined,
    });
  };

  return (
    <div className="p-6 space-y-6">
      <PageHeader
        title="Discounts & Promotions"
        subtitle="Manage discount rules and promotions"
        actions={
          <Button variant="primary" size="sm" icon={<Plus size={14} />} onClick={() => { setModal(true); setEditingId(null); setForm(defaultForm); }}>
            New Discount
          </Button>
        }
      />

      <div className="bg-white border border-gray-100 rounded-2xl shadow-sm overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-gray-50 text-xs text-gray-500 uppercase tracking-wide">
            <tr>
              <th className="px-4 py-3 text-left">Name</th>
              <th className="px-4 py-3 text-left">Type</th>
              <th className="px-4 py-3 text-right">Value</th>
              <th className="px-4 py-3 text-right">Min Order</th>
              <th className="px-4 py-3 text-left">Valid Until</th>
              <th className="px-4 py-3 text-center">Active</th>
              <th className="px-4 py-3 text-center">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-50">
            {isLoading ? (
              <tr><td colSpan={7} className="py-10 text-center text-gray-400">Loading...</td></tr>
            ) : discounts.length === 0 ? (
              <tr><td colSpan={7} className="py-10 text-center text-gray-400">No discounts yet. Create your first promotion.</td></tr>
            ) : discounts.map(d => (
              <tr key={d.id} className="hover:bg-gray-50 transition-colors">
                <td className="px-4 py-3 font-medium text-gray-900">{d.name}</td>
                <td className="px-4 py-3">
                  <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${d.type === 'percentage' ? 'bg-blue-100 text-blue-700' : 'bg-green-100 text-green-700'}`}>
                    {d.type === 'percentage' ? '%' : 'PKR'}
                  </span>
                </td>
                <td className="px-4 py-3 text-right font-semibold text-gray-900">
                  {d.type === 'percentage' ? `${d.value}%` : `PKR ${d.value.toLocaleString()}`}
                </td>
                <td className="px-4 py-3 text-right text-gray-500">
                  {d.min_order_amount ? `PKR ${d.min_order_amount.toLocaleString()}` : '—'}
                </td>
                <td className="px-4 py-3 text-gray-500 text-xs">
                  {d.valid_until ? new Date(d.valid_until).toLocaleDateString() : '—'}
                </td>
                <td className="px-4 py-3 text-center">
                  <button
                    onClick={() => toggleMut.mutate({ id: d.id, is_active: !d.is_active })}
                    className={`relative inline-flex h-5 w-9 items-center rounded-full transition-colors ${d.is_active ? 'bg-violet-600' : 'bg-gray-200'}`}
                  >
                    <span className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow transition-transform ${d.is_active ? 'translate-x-4.5' : 'translate-x-0.5'}`} />
                  </button>
                </td>
                <td className="px-4 py-3">
                  <div className="flex items-center justify-center gap-2">
                    <button onClick={() => openEdit(d)} className="p-1 text-gray-400 hover:text-violet-600 transition-colors"><Pencil size={14} /></button>
                    <button
                      onClick={() => { if (confirm('Delete this discount?')) deleteMut.mutate(d.id); }}
                      className="p-1 text-gray-400 hover:text-red-600 transition-colors"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Create/Edit Modal */}
      <Modal
        open={modal}
        onClose={() => { setModal(false); setEditingId(null); setForm(defaultForm); }}
        title={editingId ? 'Edit Discount' : 'New Discount'}
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => { setModal(false); setEditingId(null); }}>Cancel</Button>
            <Button variant="primary" loading={saveMut.isPending} onClick={handleSave}>
              {editingId ? 'Update' : 'Create'}
            </Button>
          </div>
        }
      >
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Name <span className="text-red-500">*</span></label>
            <input type="text" value={form.name} onChange={e => setForm(p => ({ ...p, name: e.target.value }))} placeholder="e.g. Weekend 10% Off" className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-violet-500" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Type</label>
              <select value={form.type} onChange={e => setForm(p => ({ ...p, type: e.target.value as 'percentage' | 'fixed' }))} className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-violet-500">
                <option value="percentage">Percentage (%)</option>
                <option value="fixed">Fixed Amount (PKR)</option>
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Value <span className="text-red-500">*</span></label>
              <input type="number" min={0} value={form.value} onChange={e => setForm(p => ({ ...p, value: e.target.value }))} placeholder={form.type === 'percentage' ? '10' : '500'} className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-violet-500" />
            </div>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Min Order Amount (PKR)</label>
            <input type="number" min={0} value={form.min_order_amount} onChange={e => setForm(p => ({ ...p, min_order_amount: e.target.value }))} placeholder="0 = no minimum" className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-violet-500" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Valid From</label>
              <input type="date" value={form.valid_from} onChange={e => setForm(p => ({ ...p, valid_from: e.target.value }))} className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-violet-500" />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Valid Until</label>
              <input type="date" value={form.valid_until} onChange={e => setForm(p => ({ ...p, valid_until: e.target.value }))} className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-violet-500" />
            </div>
          </div>
        </div>
      </Modal>
    </div>
  );
}

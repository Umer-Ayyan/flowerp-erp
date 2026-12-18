'use client';

import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { PageHeader } from '@/components/ui/PageHeader';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { AlertTriangle } from 'lucide-react';

interface YarnLot {
  id: string;
  lot_number: string;
  yarn_type: string;
  count: string;
  supplier_id: string | null;
  quantity_kg: number;
  remaining_kg: number;
  rate_per_kg: number;
  color: string | null;
  received_date: string;
  status: string;
}

const STATUS_COLORS: Record<string, string> = {
  available: 'bg-green-500/20 text-green-300',
  in_use: 'bg-blue-500/20 text-blue-300',
  consumed: 'bg-gray-600/40 text-gray-400',
};

const EMPTY_FORM = {
  lot_number: '',
  yarn_type: 'cotton',
  count: '30s',
  quantity_kg: '',
  remaining_kg: '',
  rate_per_kg: '',
  color: '',
  received_date: new Date().toISOString().slice(0, 10),
  status: 'available',
};

export default function YarnLotsPage() {
  const qc = useQueryClient();
  const [showModal, setShowModal] = useState(false);
  const [editLot, setEditLot] = useState<YarnLot | null>(null);
  const [form, setForm] = useState<typeof EMPTY_FORM>(EMPTY_FORM);

  const { data: lots = [], isLoading } = useQuery<YarnLot[]>({
    queryKey: ['textile', 'yarn-lots'],
    queryFn: () => api.get('/textile/yarn-lots').then(r => r.data),
  });

  const saveMutation = useMutation({
    mutationFn: (payload: any) =>
      editLot
        ? api.put(`/textile/yarn-lots/${editLot.id}`, payload).then(r => r.data)
        : api.post('/textile/yarn-lots', payload).then(r => r.data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['textile', 'yarn-lots'] });
      setShowModal(false);
      setEditLot(null);
      setForm(EMPTY_FORM);
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.delete(`/textile/yarn-lots/${id}`).then(r => r.data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['textile', 'yarn-lots'] }),
  });

  function openAdd() {
    setEditLot(null);
    setForm(EMPTY_FORM);
    setShowModal(true);
  }

  function openEdit(lot: YarnLot) {
    setEditLot(lot);
    setForm({
      lot_number: lot.lot_number,
      yarn_type: lot.yarn_type,
      count: lot.count,
      quantity_kg: String(lot.quantity_kg),
      remaining_kg: String(lot.remaining_kg),
      rate_per_kg: String(lot.rate_per_kg),
      color: lot.color ?? '',
      received_date: lot.received_date,
      status: lot.status,
    });
    setShowModal(true);
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    saveMutation.mutate({
      ...form,
      quantity_kg: parseFloat(form.quantity_kg) || 0,
      remaining_kg: parseFloat(form.remaining_kg) || parseFloat(form.quantity_kg) || 0,
      rate_per_kg: parseFloat(form.rate_per_kg) || 0,
    });
  }

  const f = (k: keyof typeof EMPTY_FORM) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
    setForm(prev => ({ ...prev, [k]: e.target.value }));

  return (
    <div className="p-6 space-y-6">
      <PageHeader
        title="Yarn Lot Management"
        actions={<Button onClick={openAdd}>+ Add Yarn Lot</Button>}
      />

      <div className="bg-white border border-gray-200 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-gray-200 text-gray-400 text-xs uppercase">
                <th className="px-4 py-3 text-left">Lot #</th>
                <th className="px-4 py-3 text-left">Type</th>
                <th className="px-4 py-3 text-left">Count</th>
                <th className="px-4 py-3 text-right">Qty (kg)</th>
                <th className="px-4 py-3 text-right">Remaining (kg)</th>
                <th className="px-4 py-3 text-right">Rate/kg</th>
                <th className="px-4 py-3 text-left">Color</th>
                <th className="px-4 py-3 text-left">Received</th>
                <th className="px-4 py-3 text-left">Status</th>
                <th className="px-4 py-3 text-left">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200">
              {isLoading && (
                <tr><td colSpan={10} className="px-4 py-8 text-center text-gray-500">Loading...</td></tr>
              )}
              {!isLoading && lots.length === 0 && (
                <tr><td colSpan={10} className="px-4 py-8 text-center text-gray-500">No yarn lots found. Add the first one.</td></tr>
              )}
              {lots.map(lot => {
                const lowStock = lot.remaining_kg < lot.quantity_kg * 0.2;
                return (
                  <tr key={lot.id} className="hover:bg-gray-50 transition-colors">
                    <td className="px-4 py-3 font-mono text-[#101828] font-medium">{lot.lot_number}</td>
                    <td className="px-4 py-3 text-gray-700 capitalize">{lot.yarn_type}</td>
                    <td className="px-4 py-3 text-gray-700">{lot.count}</td>
                    <td className="px-4 py-3 text-right text-gray-700">{lot.quantity_kg.toLocaleString()}</td>
                    <td className="px-4 py-3 text-right">
                      <span className={lowStock ? 'text-orange-400 font-semibold' : 'text-gray-700'}>
                        {lot.remaining_kg.toLocaleString()}
                        {lowStock && <AlertTriangle size={12} className="inline ml-1" />}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right text-gray-700">{lot.rate_per_kg.toLocaleString()}</td>
                    <td className="px-4 py-3 text-gray-700">{lot.color ?? '—'}</td>
                    <td className="px-4 py-3 text-gray-400">{lot.received_date}</td>
                    <td className="px-4 py-3">
                      <span className={`text-xs px-2 py-1 rounded-full capitalize ${STATUS_COLORS[lot.status] ?? 'bg-gray-100 text-gray-300'}`}>
                        {lot.status.replace('_', ' ')}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex gap-2">
                        <button onClick={() => openEdit(lot)} className="text-xs text-blue-400 hover:underline">Edit</button>
                        <button
                          onClick={() => confirm('Delete this yarn lot?') && deleteMutation.mutate(lot.id)}
                          className="text-xs text-red-400 hover:underline"
                        >Delete</button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      <Modal open={showModal} onClose={() => setShowModal(false)} title={editLot ? 'Edit Yarn Lot' : 'Add Yarn Lot'}>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs text-gray-400 mb-1">Lot Number *</label>
              <input required value={form.lot_number} onChange={f('lot_number')}
                className="w-full bg-white border border-gray-200 rounded-lg px-3 py-2 text-sm text-[#101828] focus:outline-none focus:border-violet-500" />
            </div>
            <div>
              <label className="block text-xs text-gray-400 mb-1">Yarn Type *</label>
              <select value={form.yarn_type} onChange={f('yarn_type')}
                className="w-full bg-white border border-gray-200 rounded-lg px-3 py-2 text-sm text-[#101828] focus:outline-none focus:border-violet-500">
                {['cotton', 'polyester', 'blended', 'wool', 'silk', 'viscose', 'acrylic'].map(t => (
                  <option key={t} value={t}>{t}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs text-gray-400 mb-1">Count (e.g. 30s) *</label>
              <input required value={form.count} onChange={f('count')}
                className="w-full bg-white border border-gray-200 rounded-lg px-3 py-2 text-sm text-[#101828] focus:outline-none focus:border-violet-500" />
            </div>
            <div>
              <label className="block text-xs text-gray-400 mb-1">Color</label>
              <input value={form.color} onChange={f('color')}
                className="w-full bg-white border border-gray-200 rounded-lg px-3 py-2 text-sm text-[#101828] focus:outline-none focus:border-violet-500" />
            </div>
            <div>
              <label className="block text-xs text-gray-400 mb-1">Quantity (kg) *</label>
              <input required type="number" step="0.01" value={form.quantity_kg} onChange={f('quantity_kg')}
                className="w-full bg-white border border-gray-200 rounded-lg px-3 py-2 text-sm text-[#101828] focus:outline-none focus:border-violet-500" />
            </div>
            <div>
              <label className="block text-xs text-gray-400 mb-1">Remaining (kg)</label>
              <input type="number" step="0.01" value={form.remaining_kg} onChange={f('remaining_kg')}
                placeholder="Same as quantity if blank"
                className="w-full bg-white border border-gray-200 rounded-lg px-3 py-2 text-sm text-[#101828] focus:outline-none focus:border-violet-500" />
            </div>
            <div>
              <label className="block text-xs text-gray-400 mb-1">Rate per kg *</label>
              <input required type="number" step="0.01" value={form.rate_per_kg} onChange={f('rate_per_kg')}
                className="w-full bg-white border border-gray-200 rounded-lg px-3 py-2 text-sm text-[#101828] focus:outline-none focus:border-violet-500" />
            </div>
            <div>
              <label className="block text-xs text-gray-400 mb-1">Received Date *</label>
              <input required type="date" value={form.received_date} onChange={f('received_date')}
                className="w-full bg-white border border-gray-200 rounded-lg px-3 py-2 text-sm text-[#101828] focus:outline-none focus:border-violet-500" />
            </div>
            <div>
              <label className="block text-xs text-gray-400 mb-1">Status</label>
              <select value={form.status} onChange={f('status')}
                className="w-full bg-white border border-gray-200 rounded-lg px-3 py-2 text-sm text-[#101828] focus:outline-none focus:border-violet-500">
                <option value="available">Available</option>
                <option value="in_use">In Use</option>
                <option value="consumed">Consumed</option>
              </select>
            </div>
          </div>
          <div className="flex justify-end gap-3 pt-2">
            <Button variant="secondary" type="button" onClick={() => setShowModal(false)}>Cancel</Button>
            <Button type="submit" disabled={saveMutation.isPending}>
              {saveMutation.isPending ? 'Saving...' : editLot ? 'Update' : 'Add Lot'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

'use client';

import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { PageHeader } from '@/components/ui/PageHeader';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';

interface FabricStock {
  id: string;
  fabric_order_id: string | null;
  fabric_type: string;
  color: string | null;
  width_inches: number;
  available_meters: number;
  reserved_meters: number;
  rate_per_meter: number;
  location: string | null;
}

const EMPTY_FORM = {
  fabric_type: 'woven',
  color: '',
  width_inches: '',
  available_meters: '',
  reserved_meters: '0',
  rate_per_meter: '',
  location: '',
};

export default function FabricStockPage() {
  const qc = useQueryClient();
  const [showModal, setShowModal] = useState(false);
  const [form, setForm] = useState<typeof EMPTY_FORM>(EMPTY_FORM);

  const { data: stock = [], isLoading } = useQuery<FabricStock[]>({
    queryKey: ['textile', 'fabric-stock'],
    queryFn: () => api.get('/textile/fabric-stock').then(r => r.data),
  });

  const createMutation = useMutation({
    mutationFn: (payload: any) => api.post('/textile/fabric-stock', payload).then(r => r.data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['textile', 'fabric-stock'] });
      setShowModal(false);
      setForm(EMPTY_FORM);
    },
  });

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    createMutation.mutate({
      ...form,
      width_inches: parseFloat(form.width_inches) || 0,
      available_meters: parseFloat(form.available_meters) || 0,
      reserved_meters: parseFloat(form.reserved_meters) || 0,
      rate_per_meter: parseFloat(form.rate_per_meter) || 0,
    });
  }

  const f = (k: keyof typeof EMPTY_FORM) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
    setForm(prev => ({ ...prev, [k]: e.target.value }));

  const totalValue = stock.reduce((sum, s) => sum + s.available_meters * s.rate_per_meter, 0);

  return (
    <div className="p-6 space-y-6">
      <PageHeader
        title="Fabric Stock"
        actions={<Button onClick={() => setShowModal(true)}>+ Add Stock</Button>}
      />

      {/* Summary */}
      <div className="grid grid-cols-3 gap-4">
        <div className="bg-violet-900/30 border border-violet-500/20 rounded-xl p-4">
          <div className="text-2xl font-bold text-[#101828]">
            {stock.reduce((s, r) => s + r.available_meters, 0).toLocaleString()} m
          </div>
          <div className="text-xs text-gray-400 mt-1">Total Available</div>
        </div>
        <div className="bg-blue-900/30 border border-blue-500/20 rounded-xl p-4">
          <div className="text-2xl font-bold text-[#101828]">
            {stock.reduce((s, r) => s + r.reserved_meters, 0).toLocaleString()} m
          </div>
          <div className="text-xs text-gray-400 mt-1">Total Reserved</div>
        </div>
        <div className="bg-green-900/30 border border-green-500/20 rounded-xl p-4">
          <div className="text-2xl font-bold text-[#101828]">
            {totalValue.toLocaleString(undefined, { maximumFractionDigits: 0 })}
          </div>
          <div className="text-xs text-gray-400 mt-1">Total Stock Value</div>
        </div>
      </div>

      <div className="bg-white border border-gray-200 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-gray-200 text-gray-400 text-xs uppercase">
                <th className="px-4 py-3 text-left">Fabric Type</th>
                <th className="px-4 py-3 text-left">Color</th>
                <th className="px-4 py-3 text-right">Width (in)</th>
                <th className="px-4 py-3 text-right">Available (m)</th>
                <th className="px-4 py-3 text-right">Reserved (m)</th>
                <th className="px-4 py-3 text-right">Rate/m</th>
                <th className="px-4 py-3 text-right">Value</th>
                <th className="px-4 py-3 text-left">Location</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200">
              {isLoading && <tr><td colSpan={8} className="px-4 py-8 text-center text-gray-500">Loading...</td></tr>}
              {!isLoading && stock.length === 0 && (
                <tr><td colSpan={8} className="px-4 py-8 text-center text-gray-500">No fabric stock entries.</td></tr>
              )}
              {stock.map(s => (
                <tr key={s.id} className="hover:bg-gray-50 transition-colors">
                  <td className="px-4 py-3 text-gray-700 capitalize">{s.fabric_type}</td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2">
                      {s.color && (
                        <div
                          className="w-4 h-4 rounded-full border border-gray-200 flex-shrink-0"
                          style={{ backgroundColor: s.color.startsWith('#') ? s.color : '#888' }}
                          title={s.color}
                        />
                      )}
                      <span className="text-gray-700">{s.color ?? '—'}</span>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-right text-gray-700">{s.width_inches}</td>
                  <td className="px-4 py-3 text-right text-[#101828] font-medium">{s.available_meters.toLocaleString()}</td>
                  <td className="px-4 py-3 text-right text-blue-300">{s.reserved_meters.toLocaleString()}</td>
                  <td className="px-4 py-3 text-right text-gray-700">{s.rate_per_meter.toLocaleString()}</td>
                  <td className="px-4 py-3 text-right text-gray-700">
                    {(s.available_meters * s.rate_per_meter).toLocaleString(undefined, { maximumFractionDigits: 0 })}
                  </td>
                  <td className="px-4 py-3 text-gray-400">{s.location ?? '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <Modal open={showModal} onClose={() => setShowModal(false)} title="Add Fabric Stock">
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs text-gray-400 mb-1">Fabric Type *</label>
              <select value={form.fabric_type} onChange={f('fabric_type')}
                className="w-full bg-white border border-gray-200 rounded-lg px-3 py-2 text-sm text-[#101828] focus:outline-none focus:border-violet-500">
                {['woven', 'knitted', 'denim', 'twill', 'canvas', 'jersey', 'fleece'].map(t => (
                  <option key={t} value={t}>{t}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs text-gray-400 mb-1">Color / Color Code</label>
              <input value={form.color} onChange={f('color')} placeholder="#FFFFFF or color name"
                className="w-full bg-white border border-gray-200 rounded-lg px-3 py-2 text-sm text-[#101828] focus:outline-none focus:border-violet-500" />
            </div>
            <div>
              <label className="block text-xs text-gray-400 mb-1">Width (inches) *</label>
              <input required type="number" step="0.1" value={form.width_inches} onChange={f('width_inches')}
                className="w-full bg-white border border-gray-200 rounded-lg px-3 py-2 text-sm text-[#101828] focus:outline-none focus:border-violet-500" />
            </div>
            <div>
              <label className="block text-xs text-gray-400 mb-1">Available Meters *</label>
              <input required type="number" step="0.01" value={form.available_meters} onChange={f('available_meters')}
                className="w-full bg-white border border-gray-200 rounded-lg px-3 py-2 text-sm text-[#101828] focus:outline-none focus:border-violet-500" />
            </div>
            <div>
              <label className="block text-xs text-gray-400 mb-1">Reserved Meters</label>
              <input type="number" step="0.01" value={form.reserved_meters} onChange={f('reserved_meters')}
                className="w-full bg-white border border-gray-200 rounded-lg px-3 py-2 text-sm text-[#101828] focus:outline-none focus:border-violet-500" />
            </div>
            <div>
              <label className="block text-xs text-gray-400 mb-1">Rate per Meter *</label>
              <input required type="number" step="0.01" value={form.rate_per_meter} onChange={f('rate_per_meter')}
                className="w-full bg-white border border-gray-200 rounded-lg px-3 py-2 text-sm text-[#101828] focus:outline-none focus:border-violet-500" />
            </div>
            <div className="col-span-2">
              <label className="block text-xs text-gray-400 mb-1">Location (warehouse/rack)</label>
              <input value={form.location} onChange={f('location')} placeholder="e.g. Rack A-12"
                className="w-full bg-white border border-gray-200 rounded-lg px-3 py-2 text-sm text-[#101828] focus:outline-none focus:border-violet-500" />
            </div>
          </div>
          <div className="flex justify-end gap-3 pt-2">
            <Button variant="secondary" type="button" onClick={() => setShowModal(false)}>Cancel</Button>
            <Button type="submit" disabled={createMutation.isPending}>
              {createMutation.isPending ? 'Saving...' : 'Add Stock'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

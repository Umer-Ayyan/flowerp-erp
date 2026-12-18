'use client';

import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { PageHeader } from '@/components/ui/PageHeader';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';

interface FinishingRecord {
  id: string;
  fabric_order_id: string;
  process_type: string;
  input_meters: number;
  output_meters: number;
  shrinkage_percent: number;
  process_date: string;
  status: string;
  notes: string | null;
}

interface FabricOrder { id: string; order_number: string; }

const STATUS_COLORS: Record<string, string> = {
  pending: 'bg-yellow-500/20 text-yellow-300',
  completed: 'bg-green-500/20 text-green-300',
};

const EMPTY_FORM = {
  fabric_order_id: '',
  process_type: 'bleaching',
  input_meters: '',
  output_meters: '',
  shrinkage_percent: '0',
  process_date: new Date().toISOString().slice(0, 10),
  status: 'pending',
  notes: '',
};

export default function FinishingPage() {
  const qc = useQueryClient();
  const [showModal, setShowModal] = useState(false);
  const [form, setForm] = useState<typeof EMPTY_FORM>(EMPTY_FORM);

  const { data: records = [], isLoading } = useQuery<FinishingRecord[]>({
    queryKey: ['textile', 'finishing'],
    queryFn: () => api.get('/textile/finishing').then(r => r.data),
  });

  const { data: orders = [] } = useQuery<FabricOrder[]>({
    queryKey: ['textile', 'fabric-orders'],
    queryFn: () => api.get('/textile/fabric-orders').then(r => r.data),
  });

  const createMutation = useMutation({
    mutationFn: (payload: any) => api.post('/textile/finishing', payload).then(r => r.data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['textile', 'finishing'] });
      setShowModal(false);
      setForm(EMPTY_FORM);
    },
  });

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const input = parseFloat(form.input_meters) || 0;
    const output = parseFloat(form.output_meters) || input;
    const shrinkage = input > 0 ? ((input - output) / input) * 100 : parseFloat(form.shrinkage_percent) || 0;
    createMutation.mutate({
      ...form,
      input_meters: input,
      output_meters: output,
      shrinkage_percent: parseFloat(form.shrinkage_percent) || shrinkage,
      fabric_order_id: form.fabric_order_id || undefined,
    });
  }

  const f = (k: keyof typeof EMPTY_FORM) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) =>
    setForm(prev => ({ ...prev, [k]: e.target.value }));

  const orderMap = Object.fromEntries(orders.map(o => [o.id, o.order_number]));

  return (
    <div className="p-6 space-y-6">
      <PageHeader
        title="Finishing Process"
        actions={<Button onClick={() => setShowModal(true)}>+ Add Finishing Record</Button>}
      />

      <div className="bg-white border border-gray-200 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-gray-200 text-gray-400 text-xs uppercase">
                <th className="px-4 py-3 text-left">Fabric Order</th>
                <th className="px-4 py-3 text-left">Process Type</th>
                <th className="px-4 py-3 text-right">Input (m)</th>
                <th className="px-4 py-3 text-right">Output (m)</th>
                <th className="px-4 py-3 text-right">Shrinkage %</th>
                <th className="px-4 py-3 text-left">Date</th>
                <th className="px-4 py-3 text-left">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200">
              {isLoading && <tr><td colSpan={7} className="px-4 py-8 text-center text-gray-500">Loading...</td></tr>}
              {!isLoading && records.length === 0 && (
                <tr><td colSpan={7} className="px-4 py-8 text-center text-gray-500">No finishing records yet.</td></tr>
              )}
              {records.map(r => (
                <tr key={r.id} className="hover:bg-gray-50 transition-colors">
                  <td className="px-4 py-3 text-gray-700">{orderMap[r.fabric_order_id] ?? r.fabric_order_id.slice(0, 8)}</td>
                  <td className="px-4 py-3 text-gray-700 capitalize">{r.process_type}</td>
                  <td className="px-4 py-3 text-right text-gray-700">{r.input_meters.toLocaleString()}</td>
                  <td className="px-4 py-3 text-right text-gray-700">{r.output_meters.toLocaleString()}</td>
                  <td className="px-4 py-3 text-right">
                    <span className={r.shrinkage_percent > 5 ? 'text-orange-400' : 'text-gray-700'}>
                      {r.shrinkage_percent.toFixed(1)}%
                    </span>
                  </td>
                  <td className="px-4 py-3 text-gray-400">{r.process_date}</td>
                  <td className="px-4 py-3">
                    <span className={`text-xs px-2 py-1 rounded-full capitalize ${STATUS_COLORS[r.status] ?? 'bg-gray-100 text-gray-300'}`}>
                      {r.status}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <Modal open={showModal} onClose={() => setShowModal(false)} title="Add Finishing Record">
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs text-gray-400 mb-1">Fabric Order *</label>
              <select required value={form.fabric_order_id} onChange={f('fabric_order_id')}
                className="w-full bg-white border border-gray-200 rounded-lg px-3 py-2 text-sm text-[#101828] focus:outline-none focus:border-violet-500">
                <option value="">— Select Order —</option>
                {orders.map(o => <option key={o.id} value={o.id}>{o.order_number}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs text-gray-400 mb-1">Process Type *</label>
              <select required value={form.process_type} onChange={f('process_type')}
                className="w-full bg-white border border-gray-200 rounded-lg px-3 py-2 text-sm text-[#101828] focus:outline-none focus:border-violet-500">
                {['bleaching', 'softening', 'calendering', 'sanforizing', 'mercerizing', 'singeing', 'stentering'].map(t => (
                  <option key={t} value={t}>{t}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs text-gray-400 mb-1">Input Meters *</label>
              <input required type="number" step="0.01" value={form.input_meters} onChange={f('input_meters')}
                className="w-full bg-white border border-gray-200 rounded-lg px-3 py-2 text-sm text-[#101828] focus:outline-none focus:border-violet-500" />
            </div>
            <div>
              <label className="block text-xs text-gray-400 mb-1">Output Meters</label>
              <input type="number" step="0.01" value={form.output_meters} onChange={f('output_meters')}
                className="w-full bg-white border border-gray-200 rounded-lg px-3 py-2 text-sm text-[#101828] focus:outline-none focus:border-violet-500" />
            </div>
            <div>
              <label className="block text-xs text-gray-400 mb-1">Shrinkage %</label>
              <input type="number" step="0.1" value={form.shrinkage_percent} onChange={f('shrinkage_percent')}
                className="w-full bg-white border border-gray-200 rounded-lg px-3 py-2 text-sm text-[#101828] focus:outline-none focus:border-violet-500" />
            </div>
            <div>
              <label className="block text-xs text-gray-400 mb-1">Process Date *</label>
              <input required type="date" value={form.process_date} onChange={f('process_date')}
                className="w-full bg-white border border-gray-200 rounded-lg px-3 py-2 text-sm text-[#101828] focus:outline-none focus:border-violet-500" />
            </div>
            <div>
              <label className="block text-xs text-gray-400 mb-1">Status</label>
              <select value={form.status} onChange={f('status')}
                className="w-full bg-white border border-gray-200 rounded-lg px-3 py-2 text-sm text-[#101828] focus:outline-none focus:border-violet-500">
                <option value="pending">Pending</option>
                <option value="completed">Completed</option>
              </select>
            </div>
          </div>
          <div>
            <label className="block text-xs text-gray-400 mb-1">Notes</label>
            <textarea value={form.notes} onChange={f('notes')} rows={2}
              className="w-full bg-white border border-gray-200 rounded-lg px-3 py-2 text-sm text-[#101828] focus:outline-none focus:border-violet-500 resize-none" />
          </div>
          <div className="flex justify-end gap-3 pt-2">
            <Button variant="secondary" type="button" onClick={() => setShowModal(false)}>Cancel</Button>
            <Button type="submit" disabled={createMutation.isPending}>
              {createMutation.isPending ? 'Saving...' : 'Add Record'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

'use client';

import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { PageHeader } from '@/components/ui/PageHeader';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';

interface FabricOrder {
  id: string;
  order_number: string;
  fabric_type: string;
  design_reference: string | null;
  width_inches: number;
  target_meters: number;
  produced_meters: number;
  yarn_lot_id: string | null;
  yarn_consumed_kg: number;
  machine_id: string | null;
  start_date: string | null;
  end_date: string | null;
  status: string;
  notes: string | null;
}

interface YarnLot { id: string; lot_number: string; yarn_type: string; }
interface Machine { id: string; name: string; machine_type: string; }

const STATUS_COLORS: Record<string, string> = {
  planned: 'bg-gray-500/20 text-gray-700',
  in_progress: 'bg-blue-500/20 text-blue-300',
  completed: 'bg-green-500/20 text-green-300',
  cancelled: 'bg-red-500/20 text-red-300',
};

const EMPTY_FORM = {
  fabric_type: 'woven',
  design_reference: '',
  width_inches: '',
  target_meters: '',
  yarn_lot_id: '',
  machine_id: '',
  start_date: new Date().toISOString().slice(0, 10),
  end_date: '',
  notes: '',
};

const EMPTY_PROGRESS = {
  produced_meters: '',
  yarn_consumed_kg: '',
  status: 'in_progress',
};

export default function FabricOrdersPage() {
  const qc = useQueryClient();
  const [showModal, setShowModal] = useState(false);
  const [showProgress, setShowProgress] = useState(false);
  const [selectedOrder, setSelectedOrder] = useState<FabricOrder | null>(null);
  const [form, setForm] = useState<typeof EMPTY_FORM>(EMPTY_FORM);
  const [progress, setProgress] = useState<typeof EMPTY_PROGRESS>(EMPTY_PROGRESS);

  const { data: orders = [], isLoading } = useQuery<FabricOrder[]>({
    queryKey: ['textile', 'fabric-orders'],
    queryFn: () => api.get('/textile/fabric-orders').then(r => r.data),
  });

  const { data: yarnLots = [] } = useQuery<YarnLot[]>({
    queryKey: ['textile', 'yarn-lots'],
    queryFn: () => api.get('/textile/yarn-lots').then(r => r.data),
  });

  const { data: machines = [] } = useQuery<Machine[]>({
    queryKey: ['textile', 'machines'],
    queryFn: () => api.get('/textile/machines').then(r => r.data),
  });

  const createMutation = useMutation({
    mutationFn: (payload: any) => api.post('/textile/fabric-orders', payload).then(r => r.data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['textile', 'fabric-orders'] });
      setShowModal(false);
      setForm(EMPTY_FORM);
    },
  });

  const progressMutation = useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: any }) =>
      api.post(`/textile/fabric-orders/${id}/update-progress`, payload).then(r => r.data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['textile', 'fabric-orders'] });
      setShowProgress(false);
      setSelectedOrder(null);
      setProgress(EMPTY_PROGRESS);
    },
  });

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    createMutation.mutate({
      ...form,
      width_inches: parseFloat(form.width_inches) || 0,
      target_meters: parseFloat(form.target_meters) || 0,
      yarn_lot_id: form.yarn_lot_id || null,
      machine_id: form.machine_id || null,
    });
  }

  function handleProgressSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedOrder) return;
    progressMutation.mutate({
      id: selectedOrder.id,
      payload: {
        produced_meters: parseFloat(progress.produced_meters) || 0,
        yarn_consumed_kg: parseFloat(progress.yarn_consumed_kg) || 0,
        status: progress.status,
      },
    });
  }

  function openProgress(order: FabricOrder) {
    setSelectedOrder(order);
    setProgress({
      produced_meters: String(order.produced_meters),
      yarn_consumed_kg: String(order.yarn_consumed_kg),
      status: order.status,
    });
    setShowProgress(true);
  }

  const f = (k: keyof typeof EMPTY_FORM) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) =>
    setForm(prev => ({ ...prev, [k]: e.target.value }));

  const p = (k: keyof typeof EMPTY_PROGRESS) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
    setProgress(prev => ({ ...prev, [k]: e.target.value }));

  return (
    <div className="p-6 space-y-6">
      <PageHeader
        title="Fabric Production Orders"
        actions={<Button onClick={() => setShowModal(true)}>+ New Order</Button>}
      />

      <div className="bg-white border border-gray-200 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-gray-200 text-gray-400 text-xs uppercase">
                <th className="px-4 py-3 text-left">Order #</th>
                <th className="px-4 py-3 text-left">Fabric Type</th>
                <th className="px-4 py-3 text-right">Target (m)</th>
                <th className="px-4 py-3 text-left">Progress</th>
                <th className="px-4 py-3 text-left">Status</th>
                <th className="px-4 py-3 text-left">Start</th>
                <th className="px-4 py-3 text-left">End</th>
                <th className="px-4 py-3 text-left">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200">
              {isLoading && (
                <tr><td colSpan={8} className="px-4 py-8 text-center text-gray-500">Loading...</td></tr>
              )}
              {!isLoading && orders.length === 0 && (
                <tr><td colSpan={8} className="px-4 py-8 text-center text-gray-500">No fabric orders. Create the first one.</td></tr>
              )}
              {orders.map(order => {
                const pct = order.target_meters > 0 ? Math.min(100, (order.produced_meters / order.target_meters) * 100) : 0;
                return (
                  <tr key={order.id} className="hover:bg-gray-50 transition-colors">
                    <td className="px-4 py-3 font-mono text-[#101828] font-medium">{order.order_number}</td>
                    <td className="px-4 py-3 text-gray-700 capitalize">{order.fabric_type}</td>
                    <td className="px-4 py-3 text-right text-gray-700">{order.target_meters.toLocaleString()}</td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2 min-w-[120px]">
                        <div className="flex-1 bg-white rounded-full h-1.5">
                          <div
                            className="h-1.5 rounded-full bg-violet-500"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                        <span className="text-xs text-gray-400">{order.produced_meters.toLocaleString()} m</span>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <span className={`text-xs px-2 py-1 rounded-full capitalize ${STATUS_COLORS[order.status] ?? 'bg-gray-100 text-gray-300'}`}>
                        {order.status.replace('_', ' ')}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-gray-400">{order.start_date ?? '—'}</td>
                    <td className="px-4 py-3 text-gray-400">{order.end_date ?? '—'}</td>
                    <td className="px-4 py-3">
                      {order.status !== 'completed' && order.status !== 'cancelled' && (
                        <button onClick={() => openProgress(order)} className="text-xs text-violet-400 hover:underline">
                          Update Progress
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* New Order Modal */}
      <Modal open={showModal} onClose={() => setShowModal(false)} title="New Fabric Order">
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
              <label className="block text-xs text-gray-400 mb-1">Design Reference</label>
              <input value={form.design_reference} onChange={f('design_reference')}
                className="w-full bg-white border border-gray-200 rounded-lg px-3 py-2 text-sm text-[#101828] focus:outline-none focus:border-violet-500" />
            </div>
            <div>
              <label className="block text-xs text-gray-400 mb-1">Width (inches) *</label>
              <input required type="number" step="0.1" value={form.width_inches} onChange={f('width_inches')}
                className="w-full bg-white border border-gray-200 rounded-lg px-3 py-2 text-sm text-[#101828] focus:outline-none focus:border-violet-500" />
            </div>
            <div>
              <label className="block text-xs text-gray-400 mb-1">Target Meters *</label>
              <input required type="number" step="0.01" value={form.target_meters} onChange={f('target_meters')}
                className="w-full bg-white border border-gray-200 rounded-lg px-3 py-2 text-sm text-[#101828] focus:outline-none focus:border-violet-500" />
            </div>
            <div>
              <label className="block text-xs text-gray-400 mb-1">Yarn Lot</label>
              <select value={form.yarn_lot_id} onChange={f('yarn_lot_id')}
                className="w-full bg-white border border-gray-200 rounded-lg px-3 py-2 text-sm text-[#101828] focus:outline-none focus:border-violet-500">
                <option value="">— Select Yarn Lot —</option>
                {yarnLots.map(y => (
                  <option key={y.id} value={y.id}>{y.lot_number} ({y.yarn_type})</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs text-gray-400 mb-1">Machine</label>
              <select value={form.machine_id} onChange={f('machine_id')}
                className="w-full bg-white border border-gray-200 rounded-lg px-3 py-2 text-sm text-[#101828] focus:outline-none focus:border-violet-500">
                <option value="">— Select Machine —</option>
                {machines.map(m => (
                  <option key={m.id} value={m.id}>{m.name} ({m.machine_type})</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs text-gray-400 mb-1">Start Date</label>
              <input type="date" value={form.start_date} onChange={f('start_date')}
                className="w-full bg-white border border-gray-200 rounded-lg px-3 py-2 text-sm text-[#101828] focus:outline-none focus:border-violet-500" />
            </div>
            <div>
              <label className="block text-xs text-gray-400 mb-1">End Date</label>
              <input type="date" value={form.end_date} onChange={f('end_date')}
                className="w-full bg-white border border-gray-200 rounded-lg px-3 py-2 text-sm text-[#101828] focus:outline-none focus:border-violet-500" />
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
              {createMutation.isPending ? 'Creating...' : 'Create Order'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Progress Update Modal */}
      <Modal open={showProgress} onClose={() => setShowProgress(false)} title={`Update Progress — ${selectedOrder?.order_number}`}>
        <form onSubmit={handleProgressSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs text-gray-400 mb-1">Produced Meters</label>
              <input type="number" step="0.01" value={progress.produced_meters} onChange={p('produced_meters')}
                className="w-full bg-white border border-gray-200 rounded-lg px-3 py-2 text-sm text-[#101828] focus:outline-none focus:border-violet-500" />
              {selectedOrder && (
                <p className="text-xs text-gray-500 mt-1">Target: {selectedOrder.target_meters} m</p>
              )}
            </div>
            <div>
              <label className="block text-xs text-gray-400 mb-1">Yarn Consumed (kg)</label>
              <input type="number" step="0.01" value={progress.yarn_consumed_kg} onChange={p('yarn_consumed_kg')}
                className="w-full bg-white border border-gray-200 rounded-lg px-3 py-2 text-sm text-[#101828] focus:outline-none focus:border-violet-500" />
            </div>
            <div className="col-span-2">
              <label className="block text-xs text-gray-400 mb-1">Status</label>
              <select value={progress.status} onChange={p('status')}
                className="w-full bg-white border border-gray-200 rounded-lg px-3 py-2 text-sm text-[#101828] focus:outline-none focus:border-violet-500">
                <option value="planned">Planned</option>
                <option value="in_progress">In Progress</option>
                <option value="completed">Completed</option>
                <option value="cancelled">Cancelled</option>
              </select>
            </div>
          </div>
          <div className="flex justify-end gap-3 pt-2">
            <Button variant="secondary" type="button" onClick={() => setShowProgress(false)}>Cancel</Button>
            <Button type="submit" disabled={progressMutation.isPending}>
              {progressMutation.isPending ? 'Updating...' : 'Update Progress'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

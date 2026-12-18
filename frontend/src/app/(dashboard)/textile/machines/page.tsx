'use client';

import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { PageHeader } from '@/components/ui/PageHeader';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { AlertTriangle, Settings, Activity, Wrench } from 'lucide-react';

interface TextileMachine {
  id: string;
  name: string;
  machine_type: string;
  capacity: string | null;
  status: string;
  last_maintenance: string | null;
  created_at: string;
}

const STATUS_CONFIG: Record<string, { color: string; icon: React.ElementType; label: string }> = {
  running: { color: 'text-green-400 bg-green-500/20', icon: Activity, label: 'Running' },
  idle: { color: 'text-yellow-400 bg-yellow-500/20', icon: Settings, label: 'Idle' },
  maintenance: { color: 'text-red-400 bg-red-500/20', icon: Wrench, label: 'Maintenance' },
};

const EMPTY_FORM = {
  name: '',
  machine_type: 'loom',
  capacity: '',
  status: 'idle',
  last_maintenance: '',
};

export default function MachinesPage() {
  const qc = useQueryClient();
  const [showModal, setShowModal] = useState(false);
  const [form, setForm] = useState<typeof EMPTY_FORM>(EMPTY_FORM);

  const { data: machines = [], isLoading } = useQuery<TextileMachine[]>({
    queryKey: ['textile', 'machines'],
    queryFn: () => api.get('/textile/machines').then(r => r.data),
  });

  const createMutation = useMutation({
    mutationFn: (payload: any) => api.post('/textile/machines', payload).then(r => r.data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['textile', 'machines'] });
      setShowModal(false);
      setForm(EMPTY_FORM);
    },
  });

  const statusMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: string }) =>
      api.put(`/textile/machines/${id}/status`, { status }).then(r => r.data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['textile', 'machines'] }),
  });

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    createMutation.mutate(form);
  }

  const f = (k: keyof typeof EMPTY_FORM) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
    setForm(prev => ({ ...prev, [k]: e.target.value }));

  function daysSinceMaintenance(date: string | null): number | null {
    if (!date) return null;
    const d = new Date(date);
    const now = new Date();
    return Math.floor((now.getTime() - d.getTime()) / (1000 * 60 * 60 * 24));
  }

  return (
    <div className="p-6 space-y-6">
      <PageHeader
        title="Machine Management"
        actions={<Button onClick={() => setShowModal(true)}>+ Add Machine</Button>}
      />

      {isLoading && (
        <div className="text-center text-gray-500 py-12">Loading machines...</div>
      )}

      {!isLoading && machines.length === 0 && (
        <div className="text-center text-gray-500 py-12">No machines found. Add the first one.</div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {machines.map(machine => {
          const cfg = STATUS_CONFIG[machine.status] ?? STATUS_CONFIG.idle;
          const Icon = cfg.icon;
          const days = daysSinceMaintenance(machine.last_maintenance);
          const maintenanceAlert = days !== null && days > 30;

          return (
            <div key={machine.id} className="bg-white border border-gray-200 rounded-xl p-5 space-y-4">
              <div className="flex items-start justify-between">
                <div>
                  <h3 className="font-semibold text-[#101828] text-lg">{machine.name}</h3>
                  <p className="text-xs text-gray-400 capitalize mt-0.5">{machine.machine_type}</p>
                </div>
                <span className={`flex items-center gap-1.5 text-xs px-2.5 py-1 rounded-full font-medium ${cfg.color}`}>
                  <Icon size={12} />
                  {cfg.label}
                </span>
              </div>

              {machine.capacity && (
                <p className="text-sm text-gray-700">
                  <span className="text-gray-500">Capacity:</span> {machine.capacity}
                </p>
              )}

              <div className="text-sm">
                {machine.last_maintenance ? (
                  <div className="flex items-center gap-1">
                    {maintenanceAlert && <AlertTriangle size={13} className="text-orange-400" />}
                    <span className={maintenanceAlert ? 'text-orange-400' : 'text-gray-400'}>
                      Last maintenance: {machine.last_maintenance}
                      {days !== null && ` (${days}d ago)`}
                    </span>
                  </div>
                ) : (
                  <span className="text-gray-600 italic">No maintenance recorded</span>
                )}
              </div>

              {/* Quick Status Toggle */}
              <div className="flex gap-2 pt-2 border-t border-gray-200">
                {(['running', 'idle', 'maintenance'] as const).map(s => (
                  <button
                    key={s}
                    onClick={() => statusMutation.mutate({ id: machine.id, status: s })}
                    disabled={machine.status === s || statusMutation.isPending}
                    className={`flex-1 text-xs py-1.5 rounded-lg capitalize transition-colors ${
                      machine.status === s
                        ? 'bg-violet-600 text-white cursor-default'
                        : 'bg-white text-gray-400 hover:bg-gray-50 hover:text-[#101828]'
                    }`}
                  >
                    {s}
                  </button>
                ))}
              </div>
            </div>
          );
        })}
      </div>

      <Modal open={showModal} onClose={() => setShowModal(false)} title="Add Machine">
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs text-gray-400 mb-1">Machine Name *</label>
              <input required value={form.name} onChange={f('name')}
                className="w-full bg-white border border-gray-200 rounded-lg px-3 py-2 text-sm text-[#101828] focus:outline-none focus:border-violet-500" />
            </div>
            <div>
              <label className="block text-xs text-gray-400 mb-1">Machine Type *</label>
              <select value={form.machine_type} onChange={f('machine_type')}
                className="w-full bg-white border border-gray-200 rounded-lg px-3 py-2 text-sm text-[#101828] focus:outline-none focus:border-violet-500">
                {['loom', 'knitting', 'dyeing', 'finishing', 'spinning', 'warping', 'sizing'].map(t => (
                  <option key={t} value={t}>{t}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs text-gray-400 mb-1">Capacity</label>
              <input value={form.capacity} onChange={f('capacity')} placeholder="e.g. 500m/day"
                className="w-full bg-white border border-gray-200 rounded-lg px-3 py-2 text-sm text-[#101828] focus:outline-none focus:border-violet-500" />
            </div>
            <div>
              <label className="block text-xs text-gray-400 mb-1">Status</label>
              <select value={form.status} onChange={f('status')}
                className="w-full bg-white border border-gray-200 rounded-lg px-3 py-2 text-sm text-[#101828] focus:outline-none focus:border-violet-500">
                <option value="running">Running</option>
                <option value="idle">Idle</option>
                <option value="maintenance">Maintenance</option>
              </select>
            </div>
            <div className="col-span-2">
              <label className="block text-xs text-gray-400 mb-1">Last Maintenance Date</label>
              <input type="date" value={form.last_maintenance} onChange={f('last_maintenance')}
                className="w-full bg-white border border-gray-200 rounded-lg px-3 py-2 text-sm text-[#101828] focus:outline-none focus:border-violet-500" />
            </div>
          </div>
          <div className="flex justify-end gap-3 pt-2">
            <Button variant="secondary" type="button" onClick={() => setShowModal(false)}>Cancel</Button>
            <Button type="submit" disabled={createMutation.isPending}>
              {createMutation.isPending ? 'Saving...' : 'Add Machine'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

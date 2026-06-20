'use client';

import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api, getErrorMessage } from '@/lib/api';
import { PageHeader } from '@/components/ui/PageHeader';
import { Modal } from '@/components/ui/Modal';
import { FormField, Input, Textarea } from '@/components/ui/FormField';
import { Button } from '@/components/ui/Button';
import { Plus, Pencil, Trash2, Wrench, AlertTriangle, CheckCircle, Clock } from 'lucide-react';
import toast from 'react-hot-toast';

const STATUS_COLORS: Record<string, string> = {
  active: 'bg-green-100 text-green-700',
  idle: 'bg-blue-100 text-blue-700',
  maintenance: 'bg-yellow-100 text-yellow-700',
  retired: 'bg-gray-100 text-gray-500',
};

const STATUS_ICONS: Record<string, any> = {
  active: CheckCircle,
  idle: Clock,
  maintenance: Wrench,
  retired: AlertTriangle,
};

const emptyForm = {
  machine_no: '', name: '', machine_type: '', location: '',
  status: 'active', capacity_per_hour: '', capacity_unit: 'pcs',
  hourly_cost: '', last_maintenance: '', next_maintenance: '', notes: '',
};

export default function MachinesPage() {
  const qc = useQueryClient();
  const [modal, setModal] = useState<'create' | 'edit' | null>(null);
  const [selected, setSelected] = useState<any>(null);
  const [form, setForm] = useState({ ...emptyForm });
  const [deleteId, setDeleteId] = useState<string | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: ['machines'],
    queryFn: () => api.get('/manufacturing/machines').then(r => r.data),
  });

  const save = useMutation({
    mutationFn: (payload: any) =>
      modal === 'create'
        ? api.post('/manufacturing/machines', payload)
        : api.put(`/manufacturing/machines/${selected.id}`, payload),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['machines'] });
      toast.success(modal === 'create' ? 'Machine added' : 'Machine updated');
      closeModal();
    },
    onError: (e: any) => toast.error(getErrorMessage(e)),
  });

  const remove = useMutation({
    mutationFn: (id: string) => api.delete(`/manufacturing/machines/${id}`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['machines'] });
      toast.success('Machine deleted');
      setDeleteId(null);
    },
    onError: (e: any) => toast.error(getErrorMessage(e)),
  });

  const openCreate = () => { setForm({ ...emptyForm }); setModal('create'); };
  const openEdit = (m: any) => {
    setSelected(m);
    setForm({
      machine_no: m.machine_no,
      name: m.name,
      machine_type: m.machine_type || '',
      location: m.location || '',
      status: m.status,
      capacity_per_hour: m.capacity_per_hour != null ? String(m.capacity_per_hour) : '',
      capacity_unit: m.capacity_unit || 'pcs',
      hourly_cost: String(m.hourly_cost || 0),
      last_maintenance: m.last_maintenance ? m.last_maintenance.slice(0, 10) : '',
      next_maintenance: m.next_maintenance ? m.next_maintenance.slice(0, 10) : '',
      notes: m.notes || '',
    });
    setModal('edit');
  };
  const closeModal = () => { setModal(null); setSelected(null); };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    save.mutate({
      ...form,
      capacity_per_hour: form.capacity_per_hour ? parseFloat(form.capacity_per_hour) : null,
      hourly_cost: parseFloat(form.hourly_cost) || 0,
    });
  };

  const machines = data || [];
  const stats = {
    active: machines.filter((m: any) => m.status === 'active').length,
    idle: machines.filter((m: any) => m.status === 'idle').length,
    maintenance: machines.filter((m: any) => m.status === 'maintenance').length,
  };

  // Machines needing maintenance soon (within 7 days)
  const maintenanceDue = machines.filter((m: any) => {
    if (!m.next_maintenance) return false;
    const diff = new Date(m.next_maintenance).getTime() - Date.now();
    return diff >= 0 && diff <= 7 * 24 * 60 * 60 * 1000;
  });

  return (
    <div className="p-6 space-y-6">
      <PageHeader
        title="Machines & Workstations"
        subtitle="Track equipment, capacity and maintenance schedules"
        actions={<Button onClick={openCreate}><Plus size={16} className="mr-1" /> Add Machine</Button>}
      />

      {/* Stats */}
      <div className="grid grid-cols-4 gap-4">
        {[
          { label: 'Total Machines', value: machines.length, color: 'text-gray-900' },
          { label: 'Active', value: stats.active, color: 'text-green-600' },
          { label: 'Idle', value: stats.idle, color: 'text-blue-600' },
          { label: 'In Maintenance', value: stats.maintenance, color: 'text-yellow-600' },
        ].map(s => (
          <div key={s.label} className="bg-white rounded-xl border p-4">
            <div className={`text-2xl font-bold ${s.color}`}>{s.value}</div>
            <div className="text-xs text-gray-500 mt-1">{s.label}</div>
          </div>
        ))}
      </div>

      {/* Maintenance due alert */}
      {maintenanceDue.length > 0 && (
        <div className="bg-yellow-50 border border-yellow-200 rounded-xl p-4 flex items-start gap-3">
          <AlertTriangle size={18} className="text-yellow-600 mt-0.5 flex-shrink-0" />
          <div>
            <p className="text-sm font-medium text-yellow-800">Maintenance Due Soon</p>
            <p className="text-sm text-yellow-700 mt-1">
              {maintenanceDue.map((m: any) => m.name).join(', ')} — scheduled maintenance within 7 days
            </p>
          </div>
        </div>
      )}

      {/* Table */}
      <div className="bg-white rounded-xl border overflow-hidden">
        {isLoading ? (
          <div className="text-center py-12 text-gray-400">Loading...</div>
        ) : machines.length === 0 ? (
          <div className="text-center py-12 text-gray-400">No machines added yet.</div>
        ) : (
          <table className="w-full text-sm">
            <thead className="bg-gray-50 border-b">
              <tr>
                {['Machine No', 'Name', 'Type', 'Location', 'Capacity/hr', 'Hourly Cost', 'Next Maintenance', 'Status', 'Actions'].map(h => (
                  <th key={h} className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {machines.map((m: any) => {
                const Icon = STATUS_ICONS[m.status] || Clock;
                const maintenanceDate = m.next_maintenance ? new Date(m.next_maintenance) : null;
                const isDue = maintenanceDate && (maintenanceDate.getTime() - Date.now()) <= 7 * 24 * 60 * 60 * 1000;
                return (
                  <tr key={m.id} className="border-b hover:bg-gray-50">
                    <td className="px-4 py-3 font-mono font-medium">{m.machine_no}</td>
                    <td className="px-4 py-3 font-medium text-gray-900">{m.name}</td>
                    <td className="px-4 py-3 text-gray-500">{m.machine_type || '—'}</td>
                    <td className="px-4 py-3 text-gray-500">{m.location || '—'}</td>
                    <td className="px-4 py-3 text-gray-600">
                      {m.capacity_per_hour != null ? `${m.capacity_per_hour} ${m.capacity_unit || ''}` : '—'}
                    </td>
                    <td className="px-4 py-3 text-gray-600">
                      {m.hourly_cost > 0 ? `PKR ${m.hourly_cost.toLocaleString()}` : '—'}
                    </td>
                    <td className={`px-4 py-3 text-xs ${isDue ? 'text-yellow-600 font-medium' : 'text-gray-500'}`}>
                      {maintenanceDate ? maintenanceDate.toLocaleDateString() : '—'}
                      {isDue && ' ⚠️'}
                    </td>
                    <td className="px-4 py-3">
                      <span className={`inline-flex items-center gap-1 px-2 py-1 rounded-full text-xs font-medium ${STATUS_COLORS[m.status] || 'bg-gray-100 text-gray-600'}`}>
                        <Icon size={11} />
                        {m.status}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex gap-2">
                        <button onClick={() => openEdit(m)} className="text-blue-500 hover:text-blue-700"><Pencil size={15} /></button>
                        <button onClick={() => setDeleteId(m.id)} className="text-red-500 hover:text-red-700"><Trash2 size={15} /></button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      {/* Create/Edit Modal */}
      <Modal open={!!modal} onClose={closeModal} title={modal === 'create' ? 'Add Machine' : 'Edit Machine'} size="lg">
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <FormField label="Machine Number">
              <Input placeholder="Auto-generated" value={form.machine_no} onChange={e => setForm(p => ({ ...p, machine_no: e.target.value }))} />
            </FormField>
            <FormField label="Status">
              <select className="w-full px-3 py-2.5 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-violet-500 bg-white" value={form.status} onChange={e => setForm(p => ({ ...p, status: e.target.value }))}>
                <option value="active">Active</option>
                <option value="idle">Idle</option>
                <option value="maintenance">Maintenance</option>
                <option value="retired">Retired</option>
              </select>
            </FormField>
          </div>
          <FormField label="Machine / Workstation Name" required>
            <Input value={form.name} onChange={e => setForm(p => ({ ...p, name: e.target.value }))} placeholder="e.g. CNC Machine #1, Mixing Station" required />
          </FormField>
          <div className="grid grid-cols-2 gap-4">
            <FormField label="Type">
              <Input value={form.machine_type} onChange={e => setForm(p => ({ ...p, machine_type: e.target.value }))} placeholder="e.g. CNC, Press, Mixer" />
            </FormField>
            <FormField label="Location">
              <Input value={form.location} onChange={e => setForm(p => ({ ...p, location: e.target.value }))} placeholder="e.g. Floor A, Zone 2" />
            </FormField>
          </div>
          <div className="grid grid-cols-3 gap-4">
            <FormField label="Capacity per Hour">
              <Input type="number" step="0.01" value={form.capacity_per_hour} onChange={e => setForm(p => ({ ...p, capacity_per_hour: e.target.value }))} placeholder="0" />
            </FormField>
            <FormField label="Capacity Unit">
              <Input value={form.capacity_unit} onChange={e => setForm(p => ({ ...p, capacity_unit: e.target.value }))} placeholder="pcs, kg, L" />
            </FormField>
            <FormField label="Hourly Cost (PKR)">
              <Input type="number" step="0.01" value={form.hourly_cost} onChange={e => setForm(p => ({ ...p, hourly_cost: e.target.value }))} placeholder="0" />
            </FormField>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <FormField label="Last Maintenance">
              <Input type="date" value={form.last_maintenance} onChange={e => setForm(p => ({ ...p, last_maintenance: e.target.value }))} />
            </FormField>
            <FormField label="Next Maintenance Due">
              <Input type="date" value={form.next_maintenance} onChange={e => setForm(p => ({ ...p, next_maintenance: e.target.value }))} />
            </FormField>
          </div>
          <FormField label="Notes">
            <Textarea value={form.notes} onChange={e => setForm(p => ({ ...p, notes: e.target.value }))} rows={2} />
          </FormField>
          <div className="flex justify-end gap-3 pt-2">
            <Button type="button" variant="secondary" onClick={closeModal}>Cancel</Button>
            <Button type="submit" loading={save.isPending}>
              {modal === 'create' ? 'Add Machine' : 'Save Changes'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Delete Confirm */}
      <Modal open={!!deleteId} onClose={() => setDeleteId(null)} title="Delete Machine" size="sm">
        <p className="text-gray-600 mb-4">Delete this machine? This cannot be undone.</p>
        <div className="flex justify-end gap-3">
          <Button variant="secondary" onClick={() => setDeleteId(null)}>Cancel</Button>
          <Button variant="danger" loading={remove.isPending} onClick={() => remove.mutate(deleteId!)}>Delete</Button>
        </div>
      </Modal>
    </div>
  );
}

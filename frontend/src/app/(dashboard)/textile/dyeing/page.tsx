'use client';

import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { PageHeader } from '@/components/ui/PageHeader';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';

interface DyeingRecord {
  id: string;
  fabric_order_id: string;
  batch_number: string;
  color_name: string;
  color_code: string | null;
  dye_recipe: string | null;
  fabric_meters: number;
  machine_id: string | null;
  process_date: string;
  status: string;
  quality_grade: string | null;
  rejection_meters: number;
  notes: string | null;
}

interface FabricOrder { id: string; order_number: string; fabric_type: string; }
interface Machine { id: string; name: string; }

const STATUS_COLORS: Record<string, string> = {
  pending: 'bg-yellow-500/20 text-yellow-300',
  in_process: 'bg-blue-500/20 text-blue-300',
  completed: 'bg-green-500/20 text-green-300',
  rejected: 'bg-red-500/20 text-red-300',
};

const GRADE_COLORS: Record<string, string> = {
  A: 'bg-green-500/20 text-green-300',
  B: 'bg-yellow-500/20 text-yellow-300',
  C: 'bg-orange-500/20 text-orange-300',
};

const EMPTY_FORM = {
  fabric_order_id: '',
  batch_number: '',
  color_name: '',
  color_code: '',
  dye_recipe: '',
  fabric_meters: '',
  machine_id: '',
  process_date: new Date().toISOString().slice(0, 10),
  status: 'pending',
  quality_grade: '',
  rejection_meters: '0',
  notes: '',
};

export default function DyeingPage() {
  const qc = useQueryClient();
  const [showModal, setShowModal] = useState(false);
  const [editRecord, setEditRecord] = useState<DyeingRecord | null>(null);
  const [form, setForm] = useState<typeof EMPTY_FORM>(EMPTY_FORM);

  const { data: records = [], isLoading } = useQuery<DyeingRecord[]>({
    queryKey: ['textile', 'dyeing'],
    queryFn: () => api.get('/textile/dyeing').then(r => r.data),
  });

  const { data: orders = [] } = useQuery<FabricOrder[]>({
    queryKey: ['textile', 'fabric-orders'],
    queryFn: () => api.get('/textile/fabric-orders').then(r => r.data),
  });

  const { data: machines = [] } = useQuery<Machine[]>({
    queryKey: ['textile', 'machines'],
    queryFn: () => api.get('/textile/machines').then(r => r.data),
  });

  const saveMutation = useMutation({
    mutationFn: (payload: any) =>
      editRecord
        ? api.put(`/textile/dyeing/${editRecord.id}`, payload).then(r => r.data)
        : api.post('/textile/dyeing', payload).then(r => r.data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['textile', 'dyeing'] });
      setShowModal(false);
      setEditRecord(null);
      setForm(EMPTY_FORM);
    },
  });

  function openAdd() {
    setEditRecord(null);
    setForm(EMPTY_FORM);
    setShowModal(true);
  }

  function openEdit(r: DyeingRecord) {
    setEditRecord(r);
    setForm({
      fabric_order_id: r.fabric_order_id,
      batch_number: r.batch_number,
      color_name: r.color_name,
      color_code: r.color_code ?? '',
      dye_recipe: r.dye_recipe ?? '',
      fabric_meters: String(r.fabric_meters),
      machine_id: r.machine_id ?? '',
      process_date: r.process_date,
      status: r.status,
      quality_grade: r.quality_grade ?? '',
      rejection_meters: String(r.rejection_meters),
      notes: r.notes ?? '',
    });
    setShowModal(true);
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    saveMutation.mutate({
      ...form,
      fabric_meters: parseFloat(form.fabric_meters) || 0,
      rejection_meters: parseFloat(form.rejection_meters) || 0,
      fabric_order_id: form.fabric_order_id || undefined,
      machine_id: form.machine_id || null,
      quality_grade: form.quality_grade || null,
    });
  }

  const f = (k: keyof typeof EMPTY_FORM) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) =>
    setForm(prev => ({ ...prev, [k]: e.target.value }));

  const orderMap = Object.fromEntries(orders.map(o => [o.id, o.order_number]));

  return (
    <div className="p-6 space-y-6">
      <PageHeader
        title="Dyeing Records"
        actions={<Button onClick={openAdd}>+ Add Dyeing Record</Button>}
      />

      <div className="bg-white border border-gray-200 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-gray-200 text-gray-400 text-xs uppercase">
                <th className="px-4 py-3 text-left">Batch #</th>
                <th className="px-4 py-3 text-left">Fabric Order</th>
                <th className="px-4 py-3 text-left">Color</th>
                <th className="px-4 py-3 text-right">Meters</th>
                <th className="px-4 py-3 text-right">Rejected (m)</th>
                <th className="px-4 py-3 text-left">Date</th>
                <th className="px-4 py-3 text-left">Grade</th>
                <th className="px-4 py-3 text-left">Status</th>
                <th className="px-4 py-3 text-left">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200">
              {isLoading && <tr><td colSpan={9} className="px-4 py-8 text-center text-gray-500">Loading...</td></tr>}
              {!isLoading && records.length === 0 && (
                <tr><td colSpan={9} className="px-4 py-8 text-center text-gray-500">No dyeing records yet.</td></tr>
              )}
              {records.map(r => (
                <tr key={r.id} className="hover:bg-gray-50 transition-colors">
                  <td className="px-4 py-3 font-mono text-[#101828] font-medium">{r.batch_number}</td>
                  <td className="px-4 py-3 text-gray-700">{orderMap[r.fabric_order_id] ?? r.fabric_order_id.slice(0, 8)}</td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2">
                      {r.color_code && (
                        <div
                          className="w-4 h-4 rounded-full border border-gray-200"
                          style={{ backgroundColor: r.color_code.startsWith('#') ? r.color_code : `#${r.color_code}` }}
                        />
                      )}
                      <span className="text-gray-700">{r.color_name}</span>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-right text-gray-700">{r.fabric_meters.toLocaleString()}</td>
                  <td className="px-4 py-3 text-right">
                    <span className={r.rejection_meters > 0 ? 'text-orange-400' : 'text-gray-500'}>
                      {r.rejection_meters.toLocaleString()}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-gray-400">{r.process_date}</td>
                  <td className="px-4 py-3">
                    {r.quality_grade ? (
                      <span className={`text-xs px-2 py-1 rounded-full font-bold ${GRADE_COLORS[r.quality_grade] ?? 'bg-gray-100 text-gray-300'}`}>
                        {r.quality_grade}
                      </span>
                    ) : '—'}
                  </td>
                  <td className="px-4 py-3">
                    <span className={`text-xs px-2 py-1 rounded-full capitalize ${STATUS_COLORS[r.status] ?? 'bg-gray-100 text-gray-300'}`}>
                      {r.status.replace('_', ' ')}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <button onClick={() => openEdit(r)} className="text-xs text-blue-400 hover:underline">Edit</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <Modal open={showModal} onClose={() => setShowModal(false)} title={editRecord ? 'Edit Dyeing Record' : 'Add Dyeing Record'}>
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
              <label className="block text-xs text-gray-400 mb-1">Batch Number</label>
              <input value={form.batch_number} onChange={f('batch_number')} placeholder="Auto-generated if blank"
                className="w-full bg-white border border-gray-200 rounded-lg px-3 py-2 text-sm text-[#101828] focus:outline-none focus:border-violet-500" />
            </div>
            <div>
              <label className="block text-xs text-gray-400 mb-1">Color Name *</label>
              <input required value={form.color_name} onChange={f('color_name')}
                className="w-full bg-white border border-gray-200 rounded-lg px-3 py-2 text-sm text-[#101828] focus:outline-none focus:border-violet-500" />
            </div>
            <div>
              <label className="block text-xs text-gray-400 mb-1">Color Code (hex/pantone)</label>
              <input value={form.color_code} onChange={f('color_code')} placeholder="#FF5733"
                className="w-full bg-white border border-gray-200 rounded-lg px-3 py-2 text-sm text-[#101828] focus:outline-none focus:border-violet-500" />
            </div>
            <div>
              <label className="block text-xs text-gray-400 mb-1">Fabric Meters *</label>
              <input required type="number" step="0.01" value={form.fabric_meters} onChange={f('fabric_meters')}
                className="w-full bg-white border border-gray-200 rounded-lg px-3 py-2 text-sm text-[#101828] focus:outline-none focus:border-violet-500" />
            </div>
            <div>
              <label className="block text-xs text-gray-400 mb-1">Rejection Meters</label>
              <input type="number" step="0.01" value={form.rejection_meters} onChange={f('rejection_meters')}
                className="w-full bg-white border border-gray-200 rounded-lg px-3 py-2 text-sm text-[#101828] focus:outline-none focus:border-violet-500" />
            </div>
            <div>
              <label className="block text-xs text-gray-400 mb-1">Machine</label>
              <select value={form.machine_id} onChange={f('machine_id')}
                className="w-full bg-white border border-gray-200 rounded-lg px-3 py-2 text-sm text-[#101828] focus:outline-none focus:border-violet-500">
                <option value="">— Select Machine —</option>
                {machines.map(m => <option key={m.id} value={m.id}>{m.name}</option>)}
              </select>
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
                <option value="in_process">In Process</option>
                <option value="completed">Completed</option>
                <option value="rejected">Rejected</option>
              </select>
            </div>
            <div>
              <label className="block text-xs text-gray-400 mb-1">Quality Grade</label>
              <select value={form.quality_grade} onChange={f('quality_grade')}
                className="w-full bg-white border border-gray-200 rounded-lg px-3 py-2 text-sm text-[#101828] focus:outline-none focus:border-violet-500">
                <option value="">— None —</option>
                <option value="A">A</option>
                <option value="B">B</option>
                <option value="C">C</option>
              </select>
            </div>
          </div>
          <div>
            <label className="block text-xs text-gray-400 mb-1">Dye Recipe</label>
            <textarea value={form.dye_recipe} onChange={f('dye_recipe')} rows={2}
              placeholder="Dye formula / recipe details..."
              className="w-full bg-white border border-gray-200 rounded-lg px-3 py-2 text-sm text-[#101828] focus:outline-none focus:border-violet-500 resize-none" />
          </div>
          <div>
            <label className="block text-xs text-gray-400 mb-1">Notes</label>
            <textarea value={form.notes} onChange={f('notes')} rows={2}
              className="w-full bg-white border border-gray-200 rounded-lg px-3 py-2 text-sm text-[#101828] focus:outline-none focus:border-violet-500 resize-none" />
          </div>
          <div className="flex justify-end gap-3 pt-2">
            <Button variant="secondary" type="button" onClick={() => setShowModal(false)}>Cancel</Button>
            <Button type="submit" disabled={saveMutation.isPending}>
              {saveMutation.isPending ? 'Saving...' : editRecord ? 'Update' : 'Add Record'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

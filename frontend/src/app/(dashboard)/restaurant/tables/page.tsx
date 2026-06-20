'use client';

import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api, getErrorMessage } from '@/lib/api';
import { PageHeader } from '@/components/ui/PageHeader';
import { Modal } from '@/components/ui/Modal';
import { FormField, Input, Select } from '@/components/ui/FormField';
import { Button } from '@/components/ui/Button';
import { Plus, Users, Pencil, Trash2 } from 'lucide-react';
import toast from 'react-hot-toast';

const STATUS_COLORS: Record<string, string> = {
  available: 'border-green-400 bg-green-50',
  occupied: 'border-red-400 bg-red-50',
  reserved: 'border-yellow-400 bg-yellow-50',
  cleaning: 'border-blue-400 bg-blue-50',
};

const STATUS_LABELS: Record<string, string> = {
  available: 'Available',
  occupied: 'Occupied',
  reserved: 'Reserved',
  cleaning: 'Cleaning',
};

const emptyForm = { table_no: '', floor: '', zone: '', capacity: '4', notes: '' };

export default function TablesPage() {
  const qc = useQueryClient();
  const [modal, setModal] = useState<'create' | 'edit' | 'status' | null>(null);
  const [selected, setSelected] = useState<any>(null);
  const [form, setForm] = useState({ ...emptyForm });
  const [newStatus, setNewStatus] = useState('');
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [floorFilter, setFloorFilter] = useState('');

  const { data, isLoading } = useQuery({
    queryKey: ['restaurant-tables'],
    queryFn: () => api.get('/restaurant/tables').then(r => r.data),
  });

  const save = useMutation({
    mutationFn: (p: any) => modal === 'create' ? api.post('/restaurant/tables', p) : api.put(`/restaurant/tables/${selected.id}`, p),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['restaurant-tables'] }); toast.success('Table saved'); setModal(null); },
    onError: (e: any) => toast.error(getErrorMessage(e)),
  });

  const changeStatus = useMutation({
    mutationFn: ({ id, status }: any) => api.put(`/restaurant/tables/${id}`, { status }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['restaurant-tables'] }); toast.success('Status updated'); setModal(null); },
    onError: (e: any) => toast.error(getErrorMessage(e)),
  });

  const remove = useMutation({
    mutationFn: (id: string) => api.delete(`/restaurant/tables/${id}`),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['restaurant-tables'] }); toast.success('Table deleted'); setDeleteId(null); },
    onError: (e: any) => toast.error(getErrorMessage(e)),
  });

  const tables = data || [];
  const floors = [...new Set(tables.map((t: any) => t.floor).filter(Boolean))] as string[];
  const filtered = floorFilter ? tables.filter((t: any) => t.floor === floorFilter) : tables;

  const stats = {
    available: tables.filter((t: any) => t.status === 'available').length,
    occupied: tables.filter((t: any) => t.status === 'occupied').length,
    reserved: tables.filter((t: any) => t.status === 'reserved').length,
    cleaning: tables.filter((t: any) => t.status === 'cleaning').length,
  };

  return (
    <div className="p-6 space-y-6">
      <PageHeader
        title="Tables"
        subtitle="Manage restaurant floor layout"
        actions={<Button onClick={() => { setForm({ ...emptyForm }); setModal('create'); }}><Plus size={16} className="mr-1" /> Add Table</Button>}
      />

      {/* Stats */}
      <div className="grid grid-cols-4 gap-4">
        {Object.entries(stats).map(([status, count]) => (
          <div key={status} className={`rounded-xl border-2 p-4 ${STATUS_COLORS[status]}`}>
            <div className="text-2xl font-bold text-gray-900">{count}</div>
            <div className="text-xs text-gray-600 mt-1 capitalize">{STATUS_LABELS[status]}</div>
          </div>
        ))}
      </div>

      {/* Floor filter */}
      {floors.length > 0 && (
        <div className="flex gap-2">
          <button onClick={() => setFloorFilter('')} className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${!floorFilter ? 'bg-blue-600 text-white' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'}`}>All Floors</button>
          {floors.map(f => (
            <button key={f} onClick={() => setFloorFilter(f)} className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${floorFilter === f ? 'bg-blue-600 text-white' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'}`}>{f}</button>
          ))}
        </div>
      )}

      {/* Tables Grid */}
      {isLoading ? (
        <div className="text-center py-12 text-gray-400">Loading...</div>
      ) : filtered.length === 0 ? (
        <div className="text-center py-12 text-gray-400">No tables yet. Add your first table.</div>
      ) : (
        <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 xl:grid-cols-8 gap-4">
          {filtered.map((t: any) => (
            <div key={t.id} className={`rounded-xl border-2 p-4 text-center cursor-pointer hover:shadow-md transition-all group relative ${STATUS_COLORS[t.status]}`}
              onClick={() => { setSelected(t); setNewStatus(t.status); setModal('status'); }}>
              <div className="text-lg font-bold text-gray-900">{t.table_no}</div>
              <div className="flex items-center justify-center gap-1 text-xs text-gray-500 mt-1">
                <Users size={11} />{t.capacity}
              </div>
              {t.floor && <div className="text-xs text-gray-400 mt-1">{t.floor}</div>}
              <div className="text-xs font-medium mt-2 capitalize" style={{ color: t.status === 'available' ? '#16a34a' : t.status === 'occupied' ? '#dc2626' : t.status === 'reserved' ? '#d97706' : '#2563eb' }}>
                {STATUS_LABELS[t.status]}
              </div>
              {/* Edit/Delete on hover */}
              <div className="absolute top-1 right-1 hidden group-hover:flex gap-1" onClick={e => e.stopPropagation()}>
                <button onClick={() => { setSelected(t); setForm({ table_no: t.table_no, floor: t.floor || '', zone: t.zone || '', capacity: String(t.capacity), notes: t.notes || '' }); setModal('edit'); }} className="text-blue-400 hover:text-blue-600 bg-white rounded p-0.5 shadow"><Pencil size={11} /></button>
                <button onClick={() => setDeleteId(t.id)} className="text-red-400 hover:text-red-600 bg-white rounded p-0.5 shadow"><Trash2 size={11} /></button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Add/Edit Modal */}
      <Modal open={modal === 'create' || modal === 'edit'} onClose={() => setModal(null)} title={modal === 'create' ? 'Add Table' : 'Edit Table'} size="sm">
        <form onSubmit={e => { e.preventDefault(); save.mutate({ ...form, capacity: parseInt(form.capacity) }); }} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <FormField label="Table Number" required>
              <Input value={form.table_no} onChange={e => setForm(p => ({ ...p, table_no: e.target.value }))} placeholder="T1, A3, VIP-1" required />
            </FormField>
            <FormField label="Capacity (persons)">
              <Input type="number" min="1" value={form.capacity} onChange={e => setForm(p => ({ ...p, capacity: e.target.value }))} />
            </FormField>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <FormField label="Floor">
              <Input value={form.floor} onChange={e => setForm(p => ({ ...p, floor: e.target.value }))} placeholder="Ground, 1st Floor" />
            </FormField>
            <FormField label="Zone">
              <Input value={form.zone} onChange={e => setForm(p => ({ ...p, zone: e.target.value }))} placeholder="Indoor, Outdoor, VIP" />
            </FormField>
          </div>
          <div className="flex justify-end gap-3">
            <Button type="button" variant="secondary" onClick={() => setModal(null)}>Cancel</Button>
            <Button type="submit" loading={save.isPending}>Save</Button>
          </div>
        </form>
      </Modal>

      {/* Status Modal */}
      <Modal open={modal === 'status'} onClose={() => setModal(null)} title={`Table ${selected?.table_no}`} size="sm">
        {selected && (
          <div className="space-y-4">
            <p className="text-sm text-gray-500">Capacity: {selected.capacity} persons · {selected.floor || 'No floor'}</p>
            <FormField label="Change Status">
              <Select value={newStatus} onChange={e => setNewStatus(e.target.value)}>
                <option value="available">Available</option>
                <option value="occupied">Occupied</option>
                <option value="reserved">Reserved</option>
                <option value="cleaning">Cleaning</option>
              </Select>
            </FormField>
            <div className="flex justify-end gap-3">
              <Button variant="secondary" onClick={() => setModal(null)}>Cancel</Button>
              <Button loading={changeStatus.isPending} onClick={() => changeStatus.mutate({ id: selected.id, status: newStatus })}>Update</Button>
            </div>
          </div>
        )}
      </Modal>

      {/* Delete Confirm */}
      <Modal open={!!deleteId} onClose={() => setDeleteId(null)} title="Delete Table" size="sm">
        <p className="text-gray-600 mb-4">Delete this table? Cannot be undone.</p>
        <div className="flex justify-end gap-3">
          <Button variant="secondary" onClick={() => setDeleteId(null)}>Cancel</Button>
          <Button variant="danger" loading={remove.isPending} onClick={() => remove.mutate(deleteId!)}>Delete</Button>
        </div>
      </Modal>
    </div>
  );
}

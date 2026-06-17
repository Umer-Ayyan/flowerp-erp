'use client';
import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api, getErrorMessage } from '@/lib/api';
import { PageHeader } from '@/components/ui/PageHeader';
import { DataTable } from '@/components/ui/DataTable';
import { Modal } from '@/components/ui/Modal';
import { FormField, Input, Textarea } from '@/components/ui/FormField';
import { Plus, Pencil } from 'lucide-react';
import toast from 'react-hot-toast';

const empty = { name: '', code: '', address: '', city: '', is_active: true };

export default function WarehousesPage() {
  const qc = useQueryClient();
  const [modal, setModal] = useState<'create'|'edit'|null>(null);
  const [selected, setSelected] = useState<any>(null);
  const [form, setForm] = useState({ ...empty });

  const { data, isLoading } = useQuery({
    queryKey: ['warehouses'],
    queryFn: () => api.get('/inventory/warehouses?page_size=100').then(r => r.data),
  });

  const save = useMutation({
    mutationFn: (p: any) => modal === 'create' ? api.post('/inventory/warehouses', p) : api.patch(`/inventory/warehouses/${selected.id}`, p),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['warehouses'] }); toast.success('Saved'); setModal(null); },
    onError: (e: any) => toast.error(getErrorMessage(e)),
  });

  const f = (k: string) => (e: any) => setForm(p => ({ ...p, [k]: e.target.value }));

  const columns = [
    { key: 'code', header: 'Code', render: (r: any) => <span className="font-mono text-xs bg-gray-100 px-2 py-0.5 rounded">{r.code}</span> },
    { key: 'name', header: 'Warehouse Name', render: (r: any) => <span className="font-medium">{r.name}</span> },
    { key: 'city', header: 'City', render: (r: any) => r.city || '—' },
    { key: 'address', header: 'Address', render: (r: any) => r.address || '—' },
    { key: 'status', header: 'Status', render: (r: any) => <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${r.is_active !== false ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-500'}`}>{r.is_active !== false ? 'Active' : 'Inactive'}</span> },
    { key: 'actions', header: '', render: (r: any) => (
      <div className="flex justify-end" onClick={(e: any) => e.stopPropagation()}>
        <button onClick={() => { setSelected(r); setForm({ name: r.name, code: r.code, address: r.address || '', city: r.city || '', is_active: r.is_active !== false }); setModal('edit'); }} className="p-1.5 hover:bg-violet-50 text-violet-600 rounded-lg"><Pencil className="h-4 w-4" /></button>
      </div>
    )},
  ];

  return (
    <div className="space-y-4">
      <PageHeader title="Warehouses" subtitle={`${(data?.items || data || []).length} warehouses`}
        actions={<button onClick={() => { setForm({ ...empty }); setModal('create'); }} className="flex items-center gap-2 bg-violet-600 text-white px-4 py-2 rounded-xl hover:bg-violet-700 text-sm font-medium"><Plus className="h-4 w-4" /> Add Warehouse</button>} />
      <DataTable columns={columns} data={data?.items || data || []} isLoading={isLoading} />
      <Modal open={!!modal} onClose={() => setModal(null)} title={modal === 'create' ? 'Add Warehouse' : 'Edit Warehouse'}>
        <form onSubmit={e => { e.preventDefault(); save.mutate(form); }} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <FormField label="Warehouse Name" required><Input value={form.name} onChange={f('name')} required /></FormField>
            <FormField label="Code" required><Input value={form.code} onChange={f('code')} required placeholder="WH-01" /></FormField>
          </div>
          <FormField label="City"><Input value={form.city} onChange={f('city')} placeholder="Lahore" /></FormField>
          <FormField label="Address"><Textarea value={form.address} onChange={f('address')} /></FormField>
          <div className="flex justify-end gap-3 pt-2">
            <button type="button" onClick={() => setModal(null)} className="px-4 py-2 text-sm border border-gray-300 rounded-lg hover:bg-gray-50">Cancel</button>
            <button type="submit" disabled={save.isPending} className="px-4 py-2 text-sm bg-violet-600 text-white rounded-xl hover:bg-violet-700 disabled:opacity-50">{save.isPending ? 'Saving...' : 'Save'}</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

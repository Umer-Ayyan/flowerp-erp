'use client';

import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { PageHeader } from '@/components/ui/PageHeader';
import { DataTable } from '@/components/ui/DataTable';
import { Pagination } from '@/components/ui/Pagination';
import { Modal } from '@/components/ui/Modal';
import { FormField, Input } from '@/components/ui/FormField';
import { Plus, Search, Pencil, Trash2 } from 'lucide-react';
import toast from 'react-hot-toast';

const emptyForm = { code: '', name: '', email: '', phone: '', contact_person: '', payment_terms_days: '30', tax_number: '', notes: '' };

export default function VendorsPage() {
  const qc = useQueryClient();
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [modal, setModal] = useState<'create' | 'edit' | null>(null);
  const [selected, setSelected] = useState<any>(null);
  const [form, setForm] = useState({ ...emptyForm });
  const [deleteId, setDeleteId] = useState<string | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: ['vendors', page, search],
    queryFn: () => api.get(`/purchasing/vendors?page=${page}&page_size=20&search=${search}`).then(r => r.data),
  });

  const save = useMutation({
    mutationFn: (p: any) => modal === 'create' ? api.post('/purchasing/vendors', p) : api.put(`/purchasing/vendors/${selected.id}`, p),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['vendors'] }); toast.success(modal === 'create' ? 'Vendor added' : 'Vendor updated'); closeModal(); },
    onError: (e: any) => toast.error(e?.response?.data?.detail || 'Failed'),
  });

  const remove = useMutation({
    mutationFn: (id: string) => api.delete(`/purchasing/vendors/${id}`),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['vendors'] }); toast.success('Deleted'); setDeleteId(null); },
    onError: () => toast.error('Failed to delete'),
  });

  const openCreate = () => { setForm({ ...emptyForm }); setModal('create'); };
  const openEdit = (r: any) => {
    setSelected(r);
    setForm({ code: r.code || '', name: r.name, email: r.email || '', phone: r.phone || '', contact_person: r.contact_person || '', payment_terms_days: String(r.payment_terms_days || 30), tax_number: r.tax_number || '', notes: r.notes || '' });
    setModal('edit');
  };
  const closeModal = () => { setModal(null); setSelected(null); };
  const f = (k: string) => (e: any) => setForm(p => ({ ...p, [k]: e.target.value }));

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    save.mutate({ ...form, payment_terms_days: parseInt(form.payment_terms_days) });
  };

  const columns = [
    { key: 'name', header: 'Vendor', render: (r: any) => <div><p className="font-medium">{r.name}</p><p className="text-xs text-gray-400">{r.code}</p></div> },
    { key: 'phone', header: 'Phone', render: (r: any) => r.phone || '—' },
    { key: 'email', header: 'Email', render: (r: any) => r.email || '—' },
    { key: 'contact_person', header: 'Contact', render: (r: any) => r.contact_person || '—' },
    { key: 'payment_terms_days', header: 'Terms', render: (r: any) => `${r.payment_terms_days || 30} days` },
    { key: 'actions', header: '', render: (r: any) => (
      <div className="flex gap-2 justify-end" onClick={(e: any) => e.stopPropagation()}>
        <button onClick={() => openEdit(r)} className="p-1.5 hover:bg-blue-50 text-blue-600 rounded-lg"><Pencil className="h-4 w-4" /></button>
        <button onClick={() => setDeleteId(r.id)} className="p-1.5 hover:bg-red-50 text-red-500 rounded-lg"><Trash2 className="h-4 w-4" /></button>
      </div>
    )},
  ];

  return (
    <div className="space-y-4">
      <PageHeader title="Vendors" subtitle={`${data?.total || 0} vendors`}
        actions={<button onClick={openCreate} className="flex items-center gap-2 bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 text-sm font-medium"><Plus className="h-4 w-4" /> Add Vendor</button>} />
      <div className="relative max-w-sm">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
        <input value={search} onChange={e => { setSearch(e.target.value); setPage(1); }} placeholder="Search vendors..."
          className="w-full pl-9 pr-4 py-2 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
      </div>
      <DataTable columns={columns} data={data?.items || []} isLoading={isLoading} />
      <Pagination page={page} totalPages={data?.pages || 1} total={data?.total} onPageChange={setPage} />

      <Modal open={!!modal} onClose={closeModal} title={modal === 'create' ? 'Add Vendor' : 'Edit Vendor'} size="md">
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <FormField label="Vendor Code" required><Input value={form.code} onChange={f('code')} required placeholder="VND-001" /></FormField>
            <FormField label="Vendor Name" required><Input value={form.name} onChange={f('name')} required placeholder="Company name" /></FormField>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <FormField label="Contact Person"><Input value={form.contact_person} onChange={f('contact_person')} placeholder="Person name" /></FormField>
            <FormField label="Phone"><Input value={form.phone} onChange={f('phone')} placeholder="03xx-xxxxxxx" /></FormField>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <FormField label="Email"><Input type="email" value={form.email} onChange={f('email')} placeholder="vendor@example.com" /></FormField>
            <FormField label="NTN / Tax Number"><Input value={form.tax_number} onChange={f('tax_number')} placeholder="NTN-1234567" /></FormField>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <FormField label="Payment Terms (days)"><Input type="number" value={form.payment_terms_days} onChange={f('payment_terms_days')} /></FormField>
            <FormField label="Notes"><Input value={form.notes} onChange={f('notes')} placeholder="Optional notes" /></FormField>
          </div>
          <div className="flex justify-end gap-3 pt-2">
            <button type="button" onClick={closeModal} className="px-4 py-2 text-sm border border-gray-300 rounded-lg hover:bg-gray-50">Cancel</button>
            <button type="submit" disabled={save.isPending} className="px-4 py-2 text-sm bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50">
              {save.isPending ? 'Saving...' : modal === 'create' ? 'Add Vendor' : 'Save'}
            </button>
          </div>
        </form>
      </Modal>

      <Modal open={!!deleteId} onClose={() => setDeleteId(null)} title="Delete Vendor" size="sm">
        <p className="text-gray-600 mb-6">Delete this vendor? This cannot be undone.</p>
        <div className="flex justify-end gap-3">
          <button onClick={() => setDeleteId(null)} className="px-4 py-2 text-sm border border-gray-300 hover:bg-gray-50 rounded-lg">Cancel</button>
          <button onClick={() => remove.mutate(deleteId!)} disabled={remove.isPending} className="px-4 py-2 text-sm bg-red-600 text-white rounded-lg hover:bg-red-700 disabled:opacity-50">Delete</button>
        </div>
      </Modal>
    </div>
  );
}

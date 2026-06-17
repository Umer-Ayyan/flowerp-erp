'use client';

import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { PageHeader } from '@/components/ui/PageHeader';
import { DataTable } from '@/components/ui/DataTable';
import { Pagination } from '@/components/ui/Pagination';
import { Modal } from '@/components/ui/Modal';
import { FormField, Input, Select, Textarea } from '@/components/ui/FormField';
import { Plus, Search, Pencil, Trash2 } from 'lucide-react';
import toast from 'react-hot-toast';

const emptyForm = { code: '', name: '', email: '', phone: '', contact_person: '', city: '', area: '', credit_limit: '0', payment_terms_days: '30', notes: '' };

export default function CustomersPage() {
  const qc = useQueryClient();
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [modal, setModal] = useState<'create' | 'edit' | null>(null);
  const [selected, setSelected] = useState<any>(null);
  const [form, setForm] = useState({ ...emptyForm });
  const [deleteId, setDeleteId] = useState<string | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: ['customers', page, search],
    queryFn: () => api.get(`/sales/customers?page=${page}&page_size=20&search=${search}`).then(r => r.data),
  });

  const save = useMutation({
    mutationFn: (p: any) => modal === 'create' ? api.post('/sales/customers', p) : api.put(`/sales/customers/${selected.id}`, p),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['customers'] }); toast.success(modal === 'create' ? 'Customer added' : 'Customer updated'); closeModal(); },
    onError: (e: any) => toast.error(e?.response?.data?.detail || 'Failed'),
  });

  const remove = useMutation({
    mutationFn: (id: string) => api.delete(`/sales/customers/${id}`),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['customers'] }); toast.success('Deleted'); setDeleteId(null); },
    onError: () => toast.error('Failed to delete'),
  });

  const openCreate = () => { setForm({ ...emptyForm }); setModal('create'); };
  const openEdit = (r: any) => { setSelected(r); setForm({ code: r.code || '', name: r.name, email: r.email || '', phone: r.phone || '', contact_person: r.contact_person || '', city: '', area: r.area || '', credit_limit: String(r.credit_limit || 0), payment_terms_days: String(r.payment_terms_days || 30), notes: r.notes || '' }); setModal('edit'); };
  const closeModal = () => { setModal(null); setSelected(null); };
  const f = (k: string) => (e: any) => setForm(p => ({ ...p, [k]: e.target.value }));

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    save.mutate({ ...form, credit_limit: parseFloat(form.credit_limit), payment_terms_days: parseInt(form.payment_terms_days) });
  };

  const columns = [
    { key: 'name', header: 'Name', render: (r: any) => <span className="font-medium text-gray-900">{r.name}</span> },
    { key: 'phone', header: 'Phone', render: (r: any) => r.phone || '—' },
    { key: 'email', header: 'Email', render: (r: any) => r.email || '—' },
    { key: 'city', header: 'City', render: (r: any) => r.city || '—' },
    { key: 'credit_limit', header: 'Credit Limit', render: (r: any) => `PKR ${Number(r.credit_limit || 0).toLocaleString()}` },
    { key: 'actions', header: '', render: (r: any) => (
      <div className="flex gap-2 justify-end" onClick={(e: any) => e.stopPropagation()}>
        <button onClick={() => openEdit(r)} className="p-1.5 hover:bg-blue-50 text-blue-600 rounded-lg"><Pencil className="h-4 w-4" /></button>
        <button onClick={() => setDeleteId(r.id)} className="p-1.5 hover:bg-red-50 text-red-500 rounded-lg"><Trash2 className="h-4 w-4" /></button>
      </div>
    )},
  ];

  return (
    <div className="space-y-4">
      <PageHeader title="Customers" subtitle={`${data?.total || 0} customers`}
        actions={<button onClick={openCreate} className="flex items-center gap-2 bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 text-sm font-medium"><Plus className="h-4 w-4" /> Add Customer</button>} />
      <div className="relative max-w-sm">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
        <input value={search} onChange={e => { setSearch(e.target.value); setPage(1); }} placeholder="Search customers..."
          className="w-full pl-9 pr-4 py-2 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
      </div>
      <DataTable columns={columns} data={data?.items || []} isLoading={isLoading} />
      <Pagination page={page} totalPages={data?.pages || 1} total={data?.total} onPageChange={setPage} />

      <Modal open={!!modal} onClose={closeModal} title={modal === 'create' ? 'Add Customer' : 'Edit Customer'} size="md">
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <FormField label="Customer Code" required><Input value={form.code} onChange={f('code')} required placeholder="CUST-001" /></FormField>
            <FormField label="Full Name / Company" required><Input value={form.name} onChange={f('name')} required placeholder="Customer name" /></FormField>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <FormField label="Phone"><Input value={form.phone} onChange={f('phone')} placeholder="03xx-xxxxxxx" /></FormField>
            <FormField label="Email"><Input type="email" value={form.email} onChange={f('email')} placeholder="email@example.com" /></FormField>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <FormField label="Contact Person"><Input value={form.contact_person} onChange={f('contact_person')} placeholder="Ahmed Khan" /></FormField>
            <FormField label="Area / City"><Input value={form.area} onChange={f('area')} placeholder="Lahore" /></FormField>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <FormField label="Credit Limit (PKR)"><Input type="number" step="0.01" value={form.credit_limit} onChange={f('credit_limit')} /></FormField>
            <FormField label="Payment Terms (days)"><Input type="number" value={form.payment_terms_days} onChange={f('payment_terms_days')} /></FormField>
          </div>
          <FormField label="Notes"><Input value={form.notes} onChange={f('notes')} placeholder="Any additional info" /></FormField>
          <div className="flex justify-end gap-3 pt-2">
            <button type="button" onClick={closeModal} className="px-4 py-2 text-sm border border-gray-300 rounded-lg hover:bg-gray-50">Cancel</button>
            <button type="submit" disabled={save.isPending} className="px-4 py-2 text-sm bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50">
              {save.isPending ? 'Saving...' : modal === 'create' ? 'Add Customer' : 'Save'}
            </button>
          </div>
        </form>
      </Modal>

      <Modal open={!!deleteId} onClose={() => setDeleteId(null)} title="Delete Customer" size="sm">
        <p className="text-gray-600 mb-6">Delete this customer? This cannot be undone.</p>
        <div className="flex justify-end gap-3">
          <button onClick={() => setDeleteId(null)} className="px-4 py-2 text-sm border border-gray-300 rounded-lg hover:bg-gray-50">Cancel</button>
          <button onClick={() => remove.mutate(deleteId!)} disabled={remove.isPending} className="px-4 py-2 text-sm bg-red-600 text-white rounded-lg hover:bg-red-700 disabled:opacity-50">Delete</button>
        </div>
      </Modal>
    </div>
  );
}

'use client';

import { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useSearchParams } from 'next/navigation';
import { api, getErrorMessage } from '@/lib/api';
import { Modal } from '@/components/ui/Modal';
import { FormField, Input, Select, Textarea } from '@/components/ui/FormField';
import { Pagination } from '@/components/ui/Pagination';
import { motion } from 'framer-motion';
import toast from 'react-hot-toast';
import { Plus, Search, Edit2, Trash2, Users, Mail, Phone, Building2, Briefcase } from 'lucide-react';

const CONTACT_TYPES = ['customer', 'prospect', 'partner', 'vendor', 'other'];
const CONTACT_TYPE_COLORS: Record<string, string> = {
  customer: 'bg-emerald-100 text-emerald-700',
  prospect: 'bg-blue-100 text-blue-700',
  partner: 'bg-violet-100 text-violet-700',
  vendor: 'bg-amber-100 text-amber-700',
  other: 'bg-gray-100 text-gray-600',
};

const EMPTY_FORM = {
  full_name: '',
  email: '',
  phone: '',
  position: '',
  company_name: '',
  contact_type: 'prospect',
  notes: '',
};

export default function ContactsPage() {
  const qc = useQueryClient();
  const searchParams = useSearchParams();
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [modal, setModal] = useState<'create' | 'edit' | 'delete' | null>(null);
  const [selected, setSelected] = useState<any>(null);
  const [form, setForm] = useState({ ...EMPTY_FORM });

  useEffect(() => {
    if (searchParams.get('new') === '1') openCreate();
  }, []);

  const { data, isLoading } = useQuery({
    queryKey: ['crm-contacts', page, search, typeFilter],
    queryFn: () => api.get(`/crm/contacts?page=${page}&page_size=20&search=${search}${typeFilter ? `&contact_type=${typeFilter}` : ''}`).then(r => r.data),
  });

  const createMutation = useMutation({
    mutationFn: (payload: any) => api.post('/crm/contacts', payload),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['crm-contacts'] }); toast.success('Contact created!'); setModal(null); },
    onError: (e: any) => toast.error(getErrorMessage(e)),
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: any }) => api.put(`/crm/contacts/${id}`, payload),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['crm-contacts'] }); toast.success('Contact updated!'); setModal(null); },
    onError: (e: any) => toast.error(getErrorMessage(e)),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.delete(`/crm/contacts/${id}`),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['crm-contacts'] }); toast.success('Contact deleted'); setModal(null); },
    onError: (e: any) => toast.error(getErrorMessage(e)),
  });

  function openCreate() {
    setForm({ ...EMPTY_FORM });
    setSelected(null);
    setModal('create');
  }

  function openEdit(contact: any) {
    setSelected(contact);
    setForm({
      full_name: contact.full_name || '',
      email: contact.email || '',
      phone: contact.phone || '',
      position: contact.position || '',
      company_name: contact.company_name || '',
      contact_type: contact.contact_type || 'prospect',
      notes: contact.notes || '',
    });
    setModal('edit');
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!form.full_name.trim()) { toast.error('Full name is required'); return; }
    if (modal === 'create') createMutation.mutate(form);
    else updateMutation.mutate({ id: selected.id, payload: form });
  }

  const f = (k: string) => (e: any) => setForm(p => ({ ...p, [k]: e.target.value }));
  const items: any[] = data?.items || [];
  const total: number = data?.total || 0;

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Contacts</h1>
          <p className="text-gray-500 text-sm mt-0.5">{total} total contacts</p>
        </div>
        <button
          onClick={openCreate}
          className="flex items-center gap-2 px-4 py-2 bg-violet-600 text-white rounded-xl text-sm font-medium hover:bg-violet-700 transition-colors shadow-sm"
        >
          <Plus className="h-4 w-4" /> New Contact
        </button>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-3">
        <div className="relative flex-1 min-w-48">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400 pointer-events-none" />
          <input
            className="w-full pl-9 pr-4 py-2.5 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-violet-500 bg-white"
            placeholder="Search contacts..."
            value={search}
            onChange={e => { setSearch(e.target.value); setPage(1); }}
          />
        </div>
        <select
          className="px-3 py-2.5 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-violet-500 bg-white cursor-pointer"
          value={typeFilter}
          onChange={e => { setTypeFilter(e.target.value); setPage(1); }}
        >
          <option value="">All Types</option>
          {CONTACT_TYPES.map(t => <option key={t} value={t}>{t.charAt(0).toUpperCase() + t.slice(1)}</option>)}
        </select>
      </div>

      {/* Table */}
      <div className="bg-white rounded-2xl border border-gray-100 overflow-hidden shadow-sm">
        {isLoading ? (
          <div className="p-6 space-y-3">
            {[...Array(6)].map((_, i) => <div key={i} className="h-12 bg-gray-100 rounded-lg animate-pulse" />)}
          </div>
        ) : items.length === 0 ? (
          <div className="py-16 text-center">
            <Users className="h-12 w-12 text-gray-300 mx-auto mb-3" />
            <p className="text-gray-500 font-medium">No contacts found</p>
            <p className="text-gray-400 text-sm mt-1">Add your first contact to get started</p>
            <button onClick={openCreate} className="mt-4 px-4 py-2 bg-violet-600 text-white rounded-xl text-sm font-medium hover:bg-violet-700 transition-colors">
              + New Contact
            </button>
          </div>
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-gray-100 bg-gray-50/50">
                <th className="text-left px-5 py-3.5 text-xs font-semibold text-gray-500 uppercase tracking-wide">Name</th>
                <th className="text-left px-4 py-3.5 text-xs font-semibold text-gray-500 uppercase tracking-wide">Email</th>
                <th className="text-left px-4 py-3.5 text-xs font-semibold text-gray-500 uppercase tracking-wide">Phone</th>
                <th className="text-left px-4 py-3.5 text-xs font-semibold text-gray-500 uppercase tracking-wide">Position</th>
                <th className="text-left px-4 py-3.5 text-xs font-semibold text-gray-500 uppercase tracking-wide">Company</th>
                <th className="text-left px-4 py-3.5 text-xs font-semibold text-gray-500 uppercase tracking-wide">Type</th>
                <th className="px-4 py-3.5" />
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {items.map((contact: any) => (
                <motion.tr
                  key={contact.id}
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  className="hover:bg-gray-50/60 transition-colors group"
                >
                  <td className="px-5 py-3.5">
                    <div className="flex items-center gap-3">
                      <div className="h-8 w-8 rounded-full bg-violet-100 flex items-center justify-center text-violet-700 text-xs font-bold shrink-0">
                        {contact.full_name?.charAt(0)?.toUpperCase() || '?'}
                      </div>
                      <span className="font-semibold text-gray-900 group-hover:text-violet-700 transition-colors">{contact.full_name}</span>
                    </div>
                  </td>
                  <td className="px-4 py-3.5">
                    {contact.email ? (
                      <a href={`mailto:${contact.email}`} className="flex items-center gap-1.5 text-gray-600 hover:text-violet-600 transition-colors">
                        <Mail className="h-3.5 w-3.5 text-gray-400" /> {contact.email}
                      </a>
                    ) : <span className="text-gray-300">—</span>}
                  </td>
                  <td className="px-4 py-3.5">
                    {contact.phone ? (
                      <div className="flex items-center gap-1.5 text-gray-600">
                        <Phone className="h-3.5 w-3.5 text-gray-400" /> {contact.phone}
                      </div>
                    ) : <span className="text-gray-300">—</span>}
                  </td>
                  <td className="px-4 py-3.5">
                    {contact.position ? (
                      <div className="flex items-center gap-1.5 text-gray-600">
                        <Briefcase className="h-3.5 w-3.5 text-gray-400" /> {contact.position}
                      </div>
                    ) : <span className="text-gray-300">—</span>}
                  </td>
                  <td className="px-4 py-3.5">
                    {contact.company_name ? (
                      <div className="flex items-center gap-1.5 text-gray-600">
                        <Building2 className="h-3.5 w-3.5 text-gray-400" /> {contact.company_name}
                      </div>
                    ) : <span className="text-gray-300">—</span>}
                  </td>
                  <td className="px-4 py-3.5">
                    <span className={`px-2.5 py-1 rounded-full text-xs font-medium ${CONTACT_TYPE_COLORS[contact.contact_type] || 'bg-gray-100 text-gray-600'}`}>
                      {contact.contact_type?.charAt(0).toUpperCase() + contact.contact_type?.slice(1)}
                    </span>
                  </td>
                  <td className="px-4 py-3.5">
                    <div className="flex items-center justify-end gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                      <button onClick={() => openEdit(contact)} className="p-1.5 rounded-lg hover:bg-violet-100 text-gray-400 hover:text-violet-600 transition-colors">
                        <Edit2 className="h-3.5 w-3.5" />
                      </button>
                      <button onClick={() => { setSelected(contact); setModal('delete'); }} className="p-1.5 rounded-lg hover:bg-red-100 text-gray-400 hover:text-red-600 transition-colors">
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </td>
                </motion.tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {total > 20 && <Pagination page={page} totalPages={Math.ceil(total / 20)} onPageChange={setPage} />}

      {/* Create / Edit Modal */}
      <Modal
        open={modal === 'create' || modal === 'edit'}
        onClose={() => setModal(null)}
        title={modal === 'create' ? 'New Contact' : 'Edit Contact'}
        size="lg"
        footer={
          <div className="flex justify-end gap-3">
            <button onClick={() => setModal(null)} className="px-4 py-2 text-sm font-medium text-gray-600 border border-gray-200 rounded-xl hover:bg-gray-50 transition-colors">Cancel</button>
            <button
              onClick={handleSubmit}
              disabled={createMutation.isPending || updateMutation.isPending}
              className="px-5 py-2 bg-violet-600 text-white rounded-xl text-sm font-medium hover:bg-violet-700 transition-colors disabled:opacity-60"
            >
              {createMutation.isPending || updateMutation.isPending ? 'Saving...' : modal === 'create' ? 'Create Contact' : 'Save Changes'}
            </button>
          </div>
        }
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <FormField label="Full Name" required>
              <Input placeholder="Jane Smith" value={form.full_name} onChange={f('full_name')} required />
            </FormField>
            <FormField label="Contact Type">
              <Select value={form.contact_type} onChange={f('contact_type')} options={CONTACT_TYPES.map(t => ({ value: t, label: t.charAt(0).toUpperCase() + t.slice(1) }))} />
            </FormField>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <FormField label="Email">
              <Input type="email" placeholder="jane@company.com" value={form.email} onChange={f('email')} />
            </FormField>
            <FormField label="Phone">
              <Input placeholder="+1 234 567 8900" value={form.phone} onChange={f('phone')} />
            </FormField>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <FormField label="Position / Title">
              <Input placeholder="CEO, Sales Manager..." value={form.position} onChange={f('position')} />
            </FormField>
            <FormField label="Company">
              <Input placeholder="Acme Corp" value={form.company_name} onChange={f('company_name')} />
            </FormField>
          </div>
          <FormField label="Notes">
            <Textarea placeholder="Notes about this contact..." value={form.notes} onChange={f('notes')} />
          </FormField>
        </form>
      </Modal>

      {/* Delete Modal */}
      <Modal open={modal === 'delete'} onClose={() => setModal(null)} title="Delete Contact" size="sm">
        <p className="text-gray-600 text-sm">
          Are you sure you want to delete <span className="font-semibold text-gray-900">"{selected?.full_name}"</span>?
        </p>
        <div className="flex justify-end gap-3 mt-5">
          <button onClick={() => setModal(null)} className="px-4 py-2 text-sm font-medium text-gray-600 border border-gray-200 rounded-xl hover:bg-gray-50 transition-colors">Cancel</button>
          <button onClick={() => deleteMutation.mutate(selected?.id)} disabled={deleteMutation.isPending} className="px-4 py-2 bg-red-600 text-white rounded-xl text-sm font-medium hover:bg-red-700 transition-colors disabled:opacity-60">
            {deleteMutation.isPending ? 'Deleting...' : 'Delete'}
          </button>
        </div>
      </Modal>
    </div>
  );
}

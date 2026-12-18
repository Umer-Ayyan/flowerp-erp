'use client';

import { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useSearchParams } from 'next/navigation';
import { api, getErrorMessage } from '@/lib/api';
import { formatCurrency, formatDate } from '@/lib/utils';
import { Modal } from '@/components/ui/Modal';
import { FormField, Input, Select, Textarea } from '@/components/ui/FormField';
import { Pagination } from '@/components/ui/Pagination';
import { motion } from 'framer-motion';
import toast from 'react-hot-toast';
import {
  Plus, Search, Edit2, Trash2, Building2, User, Mail,
  Phone, DollarSign, Calendar, Filter, TrendingUp,
} from 'lucide-react';

const STATUS_COLORS: Record<string, string> = {
  new: 'bg-blue-100 text-blue-700',
  contacted: 'bg-indigo-100 text-indigo-700',
  qualified: 'bg-amber-100 text-amber-700',
  proposal: 'bg-violet-100 text-violet-700',
  negotiation: 'bg-orange-100 text-orange-700',
  won: 'bg-emerald-100 text-emerald-700',
  lost: 'bg-red-100 text-red-600',
};

const STATUSES = ['new', 'contacted', 'qualified', 'proposal', 'negotiation', 'won', 'lost'];
const SOURCES = ['website', 'referral', 'cold_call', 'social_media', 'email_campaign', 'trade_show', 'partner', 'other'];
const STAGE_NAMES = ['New', 'Contacted', 'Qualified', 'Proposal', 'Negotiation', 'Won'];

const EMPTY_FORM = {
  title: '',
  company_name: '',
  contact_name: '',
  email: '',
  phone: '',
  source: '',
  status: 'new',
  pipeline_stage: 0,
  value: '',
  probability: 20,
  expected_close_date: '',
  description: '',
  notes: '',
};

export default function LeadsPage() {
  const qc = useQueryClient();
  const searchParams = useSearchParams();
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [sourceFilter, setSourceFilter] = useState('');
  const [modal, setModal] = useState<'create' | 'edit' | 'delete' | null>(null);
  const [selected, setSelected] = useState<any>(null);
  const [form, setForm] = useState<typeof EMPTY_FORM>({ ...EMPTY_FORM });

  // Open create modal if ?new=1
  useEffect(() => {
    if (searchParams.get('new') === '1') openCreate();
  }, []);

  const { data, isLoading } = useQuery({
    queryKey: ['crm-leads', page, search, statusFilter, sourceFilter],
    queryFn: () => api.get(`/crm/leads?page=${page}&page_size=20&search=${search}${statusFilter ? `&status=${statusFilter}` : ''}${sourceFilter ? `&source=${sourceFilter}` : ''}`).then(r => r.data),
  });

  const createMutation = useMutation({
    mutationFn: (payload: any) => api.post('/crm/leads', payload),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['crm-leads'] }); toast.success('Lead created!'); setModal(null); },
    onError: (e: any) => toast.error(getErrorMessage(e)),
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: any }) => api.put(`/crm/leads/${id}`, payload),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['crm-leads'] }); toast.success('Lead updated!'); setModal(null); },
    onError: (e: any) => toast.error(getErrorMessage(e)),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.delete(`/crm/leads/${id}`),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['crm-leads'] }); toast.success('Lead deleted'); setModal(null); },
    onError: (e: any) => toast.error(getErrorMessage(e)),
  });

  function openCreate() {
    setForm({ ...EMPTY_FORM });
    setSelected(null);
    setModal('create');
  }

  function openEdit(lead: any) {
    setSelected(lead);
    setForm({
      title: lead.title || '',
      company_name: lead.company_name || '',
      contact_name: lead.contact_name || '',
      email: lead.email || '',
      phone: lead.phone || '',
      source: lead.source || '',
      status: lead.status || 'new',
      pipeline_stage: lead.pipeline_stage ?? 0,
      value: lead.value?.toString() || '',
      probability: lead.probability ?? 20,
      expected_close_date: lead.expected_close_date?.split('T')[0] || '',
      description: lead.description || '',
      notes: lead.notes || '',
    });
    setModal('edit');
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!form.title.trim()) { toast.error('Title is required'); return; }
    const payload = {
      ...form,
      value: form.value ? parseFloat(form.value) : 0,
      probability: Number(form.probability),
      pipeline_stage: Number(form.pipeline_stage),
      expected_close_date: form.expected_close_date || null,
    };
    if (modal === 'create') createMutation.mutate(payload);
    else updateMutation.mutate({ id: selected.id, payload });
  }

  const f = (k: string) => (e: any) => setForm(p => ({ ...p, [k]: e.target.value }));

  const items: any[] = data?.items || [];
  const total: number = data?.total || 0;

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Leads</h1>
          <p className="text-gray-500 text-sm mt-0.5">{total} total leads</p>
        </div>
        <button
          onClick={openCreate}
          className="flex items-center gap-2 px-4 py-2 bg-violet-600 text-white rounded-xl text-sm font-medium hover:bg-violet-700 transition-colors shadow-sm"
        >
          <Plus className="h-4 w-4" /> New Lead
        </button>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-3">
        <div className="relative flex-1 min-w-48">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400 pointer-events-none" />
          <input
            className="w-full pl-9 pr-4 py-2.5 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-violet-500 bg-white"
            placeholder="Search leads..."
            value={search}
            onChange={e => { setSearch(e.target.value); setPage(1); }}
          />
        </div>
        <div className="relative">
          <Filter className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400 pointer-events-none" />
          <select
            className="pl-9 pr-8 py-2.5 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-violet-500 bg-white appearance-none cursor-pointer"
            value={statusFilter}
            onChange={e => { setStatusFilter(e.target.value); setPage(1); }}
          >
            <option value="">All Statuses</option>
            {STATUSES.map(s => <option key={s} value={s}>{s.charAt(0).toUpperCase() + s.slice(1)}</option>)}
          </select>
        </div>
        <div className="relative">
          <select
            className="px-3 py-2.5 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-violet-500 bg-white appearance-none cursor-pointer"
            value={sourceFilter}
            onChange={e => { setSourceFilter(e.target.value); setPage(1); }}
          >
            <option value="">All Sources</option>
            {SOURCES.map(s => <option key={s} value={s}>{s.replace(/_/g, ' ')}</option>)}
          </select>
        </div>
      </div>

      {/* Table */}
      <div className="bg-white rounded-2xl border border-gray-100 overflow-hidden shadow-sm">
        {isLoading ? (
          <div className="p-6 space-y-3">
            {[...Array(6)].map((_, i) => <div key={i} className="h-12 bg-gray-100 rounded-lg animate-pulse" />)}
          </div>
        ) : items.length === 0 ? (
          <div className="py-16 text-center">
            <TrendingUp className="h-12 w-12 text-gray-700 mx-auto mb-3" />
            <p className="text-gray-500 font-medium">No leads found</p>
            <p className="text-gray-400 text-sm mt-1">Create your first lead to get started</p>
            <button onClick={openCreate} className="mt-4 px-4 py-2 bg-violet-600 text-white rounded-xl text-sm font-medium hover:bg-violet-700 transition-colors">
              + New Lead
            </button>
          </div>
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-gray-100 bg-gray-50/50">
                <th className="text-left px-5 py-3.5 text-xs font-semibold text-gray-500 uppercase tracking-wide">Lead</th>
                <th className="text-left px-4 py-3.5 text-xs font-semibold text-gray-500 uppercase tracking-wide">Company</th>
                <th className="text-left px-4 py-3.5 text-xs font-semibold text-gray-500 uppercase tracking-wide">Source</th>
                <th className="text-left px-4 py-3.5 text-xs font-semibold text-gray-500 uppercase tracking-wide">Status</th>
                <th className="text-left px-4 py-3.5 text-xs font-semibold text-gray-500 uppercase tracking-wide">Stage</th>
                <th className="text-right px-4 py-3.5 text-xs font-semibold text-gray-500 uppercase tracking-wide">Value</th>
                <th className="text-right px-4 py-3.5 text-xs font-semibold text-gray-500 uppercase tracking-wide">Prob%</th>
                <th className="text-left px-4 py-3.5 text-xs font-semibold text-gray-500 uppercase tracking-wide">Close Date</th>
                <th className="px-4 py-3.5" />
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {items.map((lead: any) => (
                <motion.tr
                  key={lead.id}
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  className="hover:bg-gray-50/60 transition-colors group"
                >
                  <td className="px-5 py-3.5">
                    <p className="font-semibold text-gray-900 group-hover:text-violet-700 transition-colors">{lead.title}</p>
                    {lead.contact_name && (
                      <p className="text-xs text-gray-400 mt-0.5 flex items-center gap-1">
                        <User className="h-3 w-3" /> {lead.contact_name}
                      </p>
                    )}
                  </td>
                  <td className="px-4 py-3.5">
                    {lead.company_name ? (
                      <div className="flex items-center gap-1.5">
                        <Building2 className="h-3.5 w-3.5 text-gray-400 shrink-0" />
                        <span className="text-gray-700">{lead.company_name}</span>
                      </div>
                    ) : <span className="text-gray-700">—</span>}
                  </td>
                  <td className="px-4 py-3.5">
                    <span className="text-gray-500 capitalize text-xs">{lead.source?.replace(/_/g, ' ') || '—'}</span>
                  </td>
                  <td className="px-4 py-3.5">
                    <span className={`px-2.5 py-1 rounded-full text-xs font-medium ${STATUS_COLORS[lead.status] || 'bg-gray-100 text-gray-600'}`}>
                      {lead.status?.charAt(0).toUpperCase() + lead.status?.slice(1)}
                    </span>
                  </td>
                  <td className="px-4 py-3.5 text-gray-600 text-xs">
                    {STAGE_NAMES[lead.pipeline_stage] || lead.pipeline_stage}
                  </td>
                  <td className="px-4 py-3.5 text-right font-semibold text-gray-800">
                    {lead.value ? formatCurrency(lead.value) : '—'}
                  </td>
                  <td className="px-4 py-3.5 text-right">
                    <span className={`text-xs font-semibold ${lead.probability >= 70 ? 'text-emerald-600' : lead.probability >= 40 ? 'text-amber-600' : 'text-gray-500'}`}>
                      {lead.probability ?? 0}%
                    </span>
                  </td>
                  <td className="px-4 py-3.5 text-gray-500 text-xs">
                    {lead.expected_close_date ? formatDate(lead.expected_close_date) : '—'}
                  </td>
                  <td className="px-4 py-3.5">
                    <div className="flex items-center justify-end gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                      <button
                        onClick={() => openEdit(lead)}
                        className="p-1.5 rounded-lg hover:bg-violet-100 text-gray-400 hover:text-violet-600 transition-colors"
                      >
                        <Edit2 className="h-3.5 w-3.5" />
                      </button>
                      <button
                        onClick={() => { setSelected(lead); setModal('delete'); }}
                        className="p-1.5 rounded-lg hover:bg-red-100 text-gray-400 hover:text-red-600 transition-colors"
                      >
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

      {/* Pagination */}
      {total > 20 && (
        <Pagination
          page={page}
          totalPages={Math.ceil(total / 20)}
          onPageChange={setPage}
        />
      )}

      {/* Create / Edit Modal */}
      <Modal
        open={modal === 'create' || modal === 'edit'}
        onClose={() => setModal(null)}
        title={modal === 'create' ? 'New Lead' : 'Edit Lead'}
        size="xl"
        footer={
          <div className="flex justify-end gap-3">
            <button onClick={() => setModal(null)} className="px-4 py-2 text-sm font-medium text-gray-600 hover:text-gray-800 border border-gray-200 rounded-xl hover:bg-gray-50 transition-colors">
              Cancel
            </button>
            <button
              onClick={handleSubmit}
              disabled={createMutation.isPending || updateMutation.isPending}
              className="px-5 py-2 bg-violet-600 text-white rounded-xl text-sm font-medium hover:bg-violet-700 transition-colors disabled:opacity-60 disabled:cursor-not-allowed"
            >
              {createMutation.isPending || updateMutation.isPending ? 'Saving...' : modal === 'create' ? 'Create Lead' : 'Save Changes'}
            </button>
          </div>
        }
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <FormField label="Lead Title" required>
            <Input placeholder="e.g., Enterprise Software Deal" value={form.title} onChange={f('title')} required />
          </FormField>

          <div className="grid grid-cols-2 gap-4">
            <FormField label="Company Name">
              <Input placeholder="Acme Corp" value={form.company_name} onChange={f('company_name')} />
            </FormField>
            <FormField label="Contact Name">
              <Input placeholder="John Smith" value={form.contact_name} onChange={f('contact_name')} />
            </FormField>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <FormField label="Email">
              <Input type="email" placeholder="john@acme.com" value={form.email} onChange={f('email')} />
            </FormField>
            <FormField label="Phone">
              <Input placeholder="+1 234 567 8900" value={form.phone} onChange={f('phone')} />
            </FormField>
          </div>

          <div className="grid grid-cols-3 gap-4">
            <FormField label="Source">
              <Select
                value={form.source}
                onChange={f('source')}
                placeholder="Select source"
                options={SOURCES.map(s => ({ value: s, label: s.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase()) }))}
              />
            </FormField>
            <FormField label="Status">
              <Select
                value={form.status}
                onChange={f('status')}
                options={STATUSES.map(s => ({ value: s, label: s.charAt(0).toUpperCase() + s.slice(1) }))}
              />
            </FormField>
            <FormField label="Pipeline Stage">
              <Select
                value={form.pipeline_stage.toString()}
                onChange={f('pipeline_stage')}
                options={STAGE_NAMES.map((name, i) => ({ value: i.toString(), label: `${i} - ${name}` }))}
              />
            </FormField>
          </div>

          <div className="grid grid-cols-3 gap-4">
            <FormField label="Value">
              <div className="relative">
                <DollarSign className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
                <Input className="pl-9" type="number" min="0" step="0.01" placeholder="0.00" value={form.value} onChange={f('value')} />
              </div>
            </FormField>
            <FormField label="Probability (%)" hint="0–100">
              <Input type="number" min="0" max="100" value={form.probability} onChange={f('probability')} />
            </FormField>
            <FormField label="Expected Close Date">
              <Input type="date" value={form.expected_close_date} onChange={f('expected_close_date')} />
            </FormField>
          </div>

          <FormField label="Description">
            <Textarea placeholder="Describe the lead opportunity..." value={form.description} onChange={f('description')} />
          </FormField>

          <FormField label="Notes">
            <Textarea placeholder="Internal notes..." value={form.notes} onChange={f('notes')} />
          </FormField>
        </form>
      </Modal>

      {/* Delete Confirmation */}
      <Modal open={modal === 'delete'} onClose={() => setModal(null)} title="Delete Lead" size="sm">
        <p className="text-gray-600 text-sm">
          Are you sure you want to delete <span className="font-semibold text-gray-900">"{selected?.title}"</span>? This action cannot be undone.
        </p>
        <div className="flex justify-end gap-3 mt-5">
          <button onClick={() => setModal(null)} className="px-4 py-2 text-sm font-medium text-gray-600 border border-gray-200 rounded-xl hover:bg-gray-50 transition-colors">
            Cancel
          </button>
          <button
            onClick={() => deleteMutation.mutate(selected?.id)}
            disabled={deleteMutation.isPending}
            className="px-4 py-2 bg-red-600 text-white rounded-xl text-sm font-medium hover:bg-red-700 transition-colors disabled:opacity-60"
          >
            {deleteMutation.isPending ? 'Deleting...' : 'Delete Lead'}
          </button>
        </div>
      </Modal>
    </div>
  );
}

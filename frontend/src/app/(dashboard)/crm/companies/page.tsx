'use client';

import { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useSearchParams } from 'next/navigation';
import { api, getErrorMessage } from '@/lib/api';
import { formatCurrency } from '@/lib/utils';
import { Modal } from '@/components/ui/Modal';
import { FormField, Input, Select, Textarea } from '@/components/ui/FormField';
import { Pagination } from '@/components/ui/Pagination';
import { motion } from 'framer-motion';
import toast from 'react-hot-toast';
import {
  Plus, Search, Edit2, Trash2, Building2, Globe, Phone,
  Mail, MapPin, Users, DollarSign, LayoutGrid, List,
} from 'lucide-react';

const INDUSTRIES = [
  'technology', 'finance', 'healthcare', 'manufacturing', 'retail',
  'education', 'real_estate', 'logistics', 'consulting', 'media', 'other',
];

const EMPTY_FORM = {
  name: '',
  industry: '',
  website: '',
  phone: '',
  email: '',
  country: '',
  city: '',
  address: '',
  annual_revenue: '',
  employee_count: '',
  notes: '',
};

export default function CompaniesPage() {
  const qc = useQueryClient();
  const searchParams = useSearchParams();
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [viewMode, setViewMode] = useState<'grid' | 'table'>('grid');
  const [modal, setModal] = useState<'create' | 'edit' | 'delete' | null>(null);
  const [selected, setSelected] = useState<any>(null);
  const [form, setForm] = useState({ ...EMPTY_FORM });

  useEffect(() => {
    if (searchParams.get('new') === '1') openCreate();
  }, []);

  const { data, isLoading } = useQuery({
    queryKey: ['crm-companies', page, search],
    queryFn: () => api.get(`/crm/companies?page=${page}&page_size=20&search=${search}`).then(r => r.data),
  });

  const createMutation = useMutation({
    mutationFn: (payload: any) => api.post('/crm/companies', payload),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['crm-companies'] }); toast.success('Company created!'); setModal(null); },
    onError: (e: any) => toast.error(getErrorMessage(e)),
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: any }) => api.put(`/crm/companies/${id}`, payload),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['crm-companies'] }); toast.success('Company updated!'); setModal(null); },
    onError: (e: any) => toast.error(getErrorMessage(e)),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.delete(`/crm/companies/${id}`),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['crm-companies'] }); toast.success('Company deleted'); setModal(null); },
    onError: (e: any) => toast.error(getErrorMessage(e)),
  });

  function openCreate() {
    setForm({ ...EMPTY_FORM });
    setSelected(null);
    setModal('create');
  }

  function openEdit(company: any) {
    setSelected(company);
    setForm({
      name: company.name || '',
      industry: company.industry || '',
      website: company.website || '',
      phone: company.phone || '',
      email: company.email || '',
      country: company.country || '',
      city: company.city || '',
      address: company.address || '',
      annual_revenue: company.annual_revenue?.toString() || '',
      employee_count: company.employee_count?.toString() || '',
      notes: company.notes || '',
    });
    setModal('edit');
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!form.name.trim()) { toast.error('Company name is required'); return; }
    const payload = {
      ...form,
      annual_revenue: form.annual_revenue ? parseFloat(form.annual_revenue) : null,
      employee_count: form.employee_count ? parseInt(form.employee_count) : null,
    };
    if (modal === 'create') createMutation.mutate(payload);
    else updateMutation.mutate({ id: selected.id, payload });
  }

  const f = (k: string) => (e: any) => setForm(p => ({ ...p, [k]: e.target.value }));
  const items: any[] = data?.items || [];
  const total: number = data?.total || 0;

  const getInitials = (name: string) => name?.split(' ').map(w => w[0]).join('').slice(0, 2).toUpperCase() || '?';
  const LOGO_COLORS = ['bg-blue-100 text-blue-700', 'bg-violet-100 text-violet-700', 'bg-emerald-100 text-emerald-700', 'bg-amber-100 text-amber-700', 'bg-rose-100 text-rose-700'];

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Companies</h1>
          <p className="text-gray-500 text-sm mt-0.5">{total} total companies</p>
        </div>
        <div className="flex items-center gap-2">
          <div className="flex items-center border border-gray-200 rounded-xl overflow-hidden">
            <button
              onClick={() => setViewMode('grid')}
              className={`p-2.5 transition-colors ${viewMode === 'grid' ? 'bg-violet-50 text-violet-600' : 'text-gray-400 hover:bg-gray-50'}`}
            >
              <LayoutGrid className="h-4 w-4" />
            </button>
            <button
              onClick={() => setViewMode('table')}
              className={`p-2.5 transition-colors ${viewMode === 'table' ? 'bg-violet-50 text-violet-600' : 'text-gray-400 hover:bg-gray-50'}`}
            >
              <List className="h-4 w-4" />
            </button>
          </div>
          <button
            onClick={openCreate}
            className="flex items-center gap-2 px-4 py-2 bg-violet-600 text-white rounded-xl text-sm font-medium hover:bg-violet-700 transition-colors shadow-sm"
          >
            <Plus className="h-4 w-4" /> New Company
          </button>
        </div>
      </div>

      {/* Search */}
      <div className="relative max-w-sm">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400 pointer-events-none" />
        <input
          className="w-full pl-9 pr-4 py-2.5 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-violet-500 bg-white"
          placeholder="Search companies..."
          value={search}
          onChange={e => { setSearch(e.target.value); setPage(1); }}
        />
      </div>

      {/* Loading */}
      {isLoading ? (
        viewMode === 'grid' ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {[...Array(6)].map((_, i) => <div key={i} className="h-44 bg-gray-100 rounded-2xl animate-pulse" />)}
          </div>
        ) : (
          <div className="bg-white rounded-2xl border border-gray-100 p-6 space-y-3">
            {[...Array(6)].map((_, i) => <div key={i} className="h-12 bg-gray-100 rounded-lg animate-pulse" />)}
          </div>
        )
      ) : items.length === 0 ? (
        <div className="py-16 text-center bg-white rounded-2xl border border-gray-100">
          <Building2 className="h-12 w-12 text-gray-300 mx-auto mb-3" />
          <p className="text-gray-500 font-medium">No companies found</p>
          <p className="text-gray-400 text-sm mt-1">Add your first company</p>
          <button onClick={openCreate} className="mt-4 px-4 py-2 bg-violet-600 text-white rounded-xl text-sm font-medium hover:bg-violet-700 transition-colors">
            + New Company
          </button>
        </div>
      ) : viewMode === 'grid' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {items.map((company: any, idx: number) => (
            <motion.div
              key={company.id}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: idx * 0.04 }}
              className="bg-white border border-gray-100 rounded-2xl p-5 hover:shadow-md hover:-translate-y-0.5 transition-all group"
            >
              <div className="flex items-start gap-3 mb-4">
                <div className={`h-11 w-11 rounded-xl flex items-center justify-center font-bold text-sm shrink-0 ${LOGO_COLORS[idx % LOGO_COLORS.length]}`}>
                  {getInitials(company.name)}
                </div>
                <div className="flex-1 min-w-0">
                  <h3 className="font-semibold text-gray-900 group-hover:text-violet-700 transition-colors truncate">{company.name}</h3>
                  {company.industry && (
                    <span className="text-xs text-gray-400 capitalize">{company.industry.replace(/_/g, ' ')}</span>
                  )}
                </div>
                <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                  <button onClick={() => openEdit(company)} className="p-1.5 rounded-lg hover:bg-violet-100 text-gray-400 hover:text-violet-600 transition-colors">
                    <Edit2 className="h-3.5 w-3.5" />
                  </button>
                  <button onClick={() => { setSelected(company); setModal('delete'); }} className="p-1.5 rounded-lg hover:bg-red-100 text-gray-400 hover:text-red-600 transition-colors">
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              <div className="space-y-1.5">
                {company.website && (
                  <a href={company.website} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 text-xs text-gray-500 hover:text-violet-600 transition-colors">
                    <Globe className="h-3.5 w-3.5 text-gray-400" />
                    <span className="truncate">{company.website.replace(/^https?:\/\//, '')}</span>
                  </a>
                )}
                {company.phone && (
                  <div className="flex items-center gap-2 text-xs text-gray-500">
                    <Phone className="h-3.5 w-3.5 text-gray-400" /> {company.phone}
                  </div>
                )}
                {company.email && (
                  <div className="flex items-center gap-2 text-xs text-gray-500">
                    <Mail className="h-3.5 w-3.5 text-gray-400" /> <span className="truncate">{company.email}</span>
                  </div>
                )}
                {(company.city || company.country) && (
                  <div className="flex items-center gap-2 text-xs text-gray-500">
                    <MapPin className="h-3.5 w-3.5 text-gray-400" />
                    {[company.city, company.country].filter(Boolean).join(', ')}
                  </div>
                )}
              </div>

              {(company.annual_revenue || company.employee_count) && (
                <div className="flex items-center gap-4 mt-4 pt-4 border-t border-gray-50">
                  {company.annual_revenue && (
                    <div className="flex items-center gap-1">
                      <DollarSign className="h-3.5 w-3.5 text-emerald-500" />
                      <span className="text-xs font-semibold text-gray-700">{formatCurrency(company.annual_revenue)}</span>
                    </div>
                  )}
                  {company.employee_count && (
                    <div className="flex items-center gap-1">
                      <Users className="h-3.5 w-3.5 text-blue-500" />
                      <span className="text-xs text-gray-600">{company.employee_count.toLocaleString()} emp.</span>
                    </div>
                  )}
                </div>
              )}
            </motion.div>
          ))}
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-gray-100 overflow-hidden shadow-sm">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-gray-100 bg-gray-50/50">
                <th className="text-left px-5 py-3.5 text-xs font-semibold text-gray-500 uppercase tracking-wide">Company</th>
                <th className="text-left px-4 py-3.5 text-xs font-semibold text-gray-500 uppercase tracking-wide">Industry</th>
                <th className="text-left px-4 py-3.5 text-xs font-semibold text-gray-500 uppercase tracking-wide">Contact</th>
                <th className="text-left px-4 py-3.5 text-xs font-semibold text-gray-500 uppercase tracking-wide">Location</th>
                <th className="text-right px-4 py-3.5 text-xs font-semibold text-gray-500 uppercase tracking-wide">Revenue</th>
                <th className="text-right px-4 py-3.5 text-xs font-semibold text-gray-500 uppercase tracking-wide">Employees</th>
                <th className="px-4 py-3.5" />
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {items.map((company: any, idx: number) => (
                <motion.tr key={company.id} initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="hover:bg-gray-50/60 transition-colors group">
                  <td className="px-5 py-3.5">
                    <div className="flex items-center gap-3">
                      <div className={`h-8 w-8 rounded-lg flex items-center justify-center font-bold text-xs shrink-0 ${LOGO_COLORS[idx % LOGO_COLORS.length]}`}>
                        {getInitials(company.name)}
                      </div>
                      <div>
                        <p className="font-semibold text-gray-900 group-hover:text-violet-700 transition-colors">{company.name}</p>
                        {company.website && <a href={company.website} target="_blank" rel="noopener noreferrer" className="text-xs text-gray-400 hover:text-violet-500">{company.website.replace(/^https?:\/\//, '')}</a>}
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3.5 text-gray-500 text-xs capitalize">{company.industry?.replace(/_/g, ' ') || '—'}</td>
                  <td className="px-4 py-3.5">
                    <div className="space-y-0.5">
                      {company.phone && <div className="flex items-center gap-1 text-xs text-gray-500"><Phone className="h-3 w-3 text-gray-400" /> {company.phone}</div>}
                      {company.email && <div className="flex items-center gap-1 text-xs text-gray-500"><Mail className="h-3 w-3 text-gray-400" /> {company.email}</div>}
                    </div>
                  </td>
                  <td className="px-4 py-3.5 text-xs text-gray-500">{[company.city, company.country].filter(Boolean).join(', ') || '—'}</td>
                  <td className="px-4 py-3.5 text-right text-sm font-semibold text-gray-800">{company.annual_revenue ? formatCurrency(company.annual_revenue) : '—'}</td>
                  <td className="px-4 py-3.5 text-right text-sm text-gray-600">{company.employee_count ? company.employee_count.toLocaleString() : '—'}</td>
                  <td className="px-4 py-3.5">
                    <div className="flex items-center justify-end gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                      <button onClick={() => openEdit(company)} className="p-1.5 rounded-lg hover:bg-violet-100 text-gray-400 hover:text-violet-600 transition-colors"><Edit2 className="h-3.5 w-3.5" /></button>
                      <button onClick={() => { setSelected(company); setModal('delete'); }} className="p-1.5 rounded-lg hover:bg-red-100 text-gray-400 hover:text-red-600 transition-colors"><Trash2 className="h-3.5 w-3.5" /></button>
                    </div>
                  </td>
                </motion.tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {total > 20 && <Pagination page={page} totalPages={Math.ceil(total / 20)} onPageChange={setPage} />}

      {/* Create / Edit Modal */}
      <Modal
        open={modal === 'create' || modal === 'edit'}
        onClose={() => setModal(null)}
        title={modal === 'create' ? 'New Company' : 'Edit Company'}
        size="xl"
        footer={
          <div className="flex justify-end gap-3">
            <button onClick={() => setModal(null)} className="px-4 py-2 text-sm font-medium text-gray-600 border border-gray-200 rounded-xl hover:bg-gray-50 transition-colors">Cancel</button>
            <button
              onClick={handleSubmit}
              disabled={createMutation.isPending || updateMutation.isPending}
              className="px-5 py-2 bg-violet-600 text-white rounded-xl text-sm font-medium hover:bg-violet-700 transition-colors disabled:opacity-60"
            >
              {createMutation.isPending || updateMutation.isPending ? 'Saving...' : modal === 'create' ? 'Create Company' : 'Save Changes'}
            </button>
          </div>
        }
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <FormField label="Company Name" required>
              <Input placeholder="Acme Corporation" value={form.name} onChange={f('name')} required />
            </FormField>
            <FormField label="Industry">
              <Select value={form.industry} onChange={f('industry')} placeholder="Select industry" options={INDUSTRIES.map(i => ({ value: i, label: i.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase()) }))} />
            </FormField>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <FormField label="Website">
              <Input type="url" placeholder="https://acme.com" value={form.website} onChange={f('website')} />
            </FormField>
            <FormField label="Email">
              <Input type="email" placeholder="info@acme.com" value={form.email} onChange={f('email')} />
            </FormField>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <FormField label="Phone">
              <Input placeholder="+1 234 567 8900" value={form.phone} onChange={f('phone')} />
            </FormField>
            <FormField label="Country">
              <Input placeholder="United States" value={form.country} onChange={f('country')} />
            </FormField>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <FormField label="City">
              <Input placeholder="New York" value={form.city} onChange={f('city')} />
            </FormField>
            <FormField label="Address">
              <Input placeholder="123 Main St" value={form.address} onChange={f('address')} />
            </FormField>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <FormField label="Annual Revenue">
              <div className="relative">
                <DollarSign className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
                <Input className="pl-9" type="number" min="0" placeholder="0" value={form.annual_revenue} onChange={f('annual_revenue')} />
              </div>
            </FormField>
            <FormField label="Employee Count">
              <div className="relative">
                <Users className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
                <Input className="pl-9" type="number" min="0" placeholder="0" value={form.employee_count} onChange={f('employee_count')} />
              </div>
            </FormField>
          </div>
          <FormField label="Notes">
            <Textarea placeholder="Notes about this company..." value={form.notes} onChange={f('notes')} />
          </FormField>
        </form>
      </Modal>

      {/* Delete Modal */}
      <Modal open={modal === 'delete'} onClose={() => setModal(null)} title="Delete Company" size="sm">
        <p className="text-gray-600 text-sm">Delete <span className="font-semibold text-gray-900">"{selected?.name}"</span>? This cannot be undone.</p>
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

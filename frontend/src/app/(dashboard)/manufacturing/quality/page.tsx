'use client';

import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api, getErrorMessage } from '@/lib/api';
import { PageHeader } from '@/components/ui/PageHeader';
import { Modal } from '@/components/ui/Modal';
import { FormField, Input, Textarea } from '@/components/ui/FormField';
import { Button } from '@/components/ui/Button';
import { Plus, Pencil, Search, CheckCircle, XCircle, Clock } from 'lucide-react';
import toast from 'react-hot-toast';

const STATUS_COLORS: Record<string, string> = {
  pending: 'bg-yellow-100 text-yellow-700',
  passed: 'bg-green-100 text-green-700',
  failed: 'bg-red-100 text-red-600',
  partial: 'bg-orange-100 text-orange-700',
};

const STATUS_ICONS: Record<string, any> = {
  pending: Clock,
  passed: CheckCircle,
  failed: XCircle,
  partial: Clock,
};

const emptyForm = {
  qc_no: '', work_order_id: '', product_name: '',
  checked_qty: '', passed_qty: '', failed_qty: '',
  status: 'pending', checked_by: '', notes: '',
};

export default function QualityPage() {
  const qc = useQueryClient();
  const [modal, setModal] = useState<'create' | 'edit' | null>(null);
  const [selected, setSelected] = useState<any>(null);
  const [form, setForm] = useState({ ...emptyForm });
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  const { data: checks, isLoading } = useQuery({
    queryKey: ['qc-checks'],
    queryFn: () => api.get('/manufacturing/quality').then(r => r.data),
  });

  const { data: wos } = useQuery({
    queryKey: ['work-orders'],
    queryFn: () => api.get('/manufacturing/work-orders').then(r => r.data),
  });

  const save = useMutation({
    mutationFn: (payload: any) =>
      modal === 'create'
        ? api.post('/manufacturing/quality', payload)
        : api.put(`/manufacturing/quality/${selected.id}`, payload),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['qc-checks'] });
      toast.success(modal === 'create' ? 'QC check created' : 'QC check updated');
      closeModal();
    },
    onError: (e: any) => toast.error(getErrorMessage(e)),
  });

  const openCreate = () => {
    setForm({ ...emptyForm });
    setModal('create');
  };

  const openEdit = (check: any) => {
    setSelected(check);
    setForm({
      qc_no: check.qc_no,
      work_order_id: check.work_order_id,
      product_name: check.product_name,
      checked_qty: String(check.checked_qty),
      passed_qty: String(check.passed_qty),
      failed_qty: String(check.failed_qty),
      status: check.status,
      checked_by: check.checked_by || '',
      notes: check.notes || '',
    });
    setModal('edit');
  };

  const closeModal = () => { setModal(null); setSelected(null); };

  const handleWOChange = (woId: string) => {
    setForm(p => ({ ...p, work_order_id: woId }));
    if (woId) {
      const wo = (wos || []).find((w: any) => w.id === woId);
      if (wo) setForm(p => ({ ...p, work_order_id: woId, product_name: wo.product_name }));
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    save.mutate({
      ...form,
      checked_qty: parseFloat(form.checked_qty) || 0,
      passed_qty: parseFloat(form.passed_qty) || 0,
      failed_qty: parseFloat(form.failed_qty) || 0,
    });
  };

  const list = (checks || []).filter((c: any) => {
    const matchSearch = !search ||
      c.qc_no.toLowerCase().includes(search.toLowerCase()) ||
      c.product_name.toLowerCase().includes(search.toLowerCase());
    const matchStatus = !statusFilter || c.status === statusFilter;
    return matchSearch && matchStatus;
  });

  // Stats
  const all = checks || [];
  const passRate = all.length
    ? Math.round((all.filter((c: any) => c.status === 'passed').length / all.length) * 100)
    : 0;

  return (
    <div className="p-6 space-y-6">
      <PageHeader
        title="Quality Control"
        subtitle="Inspect and record quality checks"
        actions={<Button onClick={openCreate}><Plus size={16} className="mr-1" /> New QC Check</Button>}
      />

      {/* Stats */}
      <div className="grid grid-cols-4 gap-4">
        {[
          { label: 'Total Checks', value: all.length, color: 'text-gray-900' },
          { label: 'Passed', value: all.filter((c: any) => c.status === 'passed').length, color: 'text-green-600' },
          { label: 'Failed', value: all.filter((c: any) => c.status === 'failed').length, color: 'text-red-600' },
          { label: 'Pass Rate', value: `${passRate}%`, color: passRate >= 80 ? 'text-green-600' : 'text-red-600' },
        ].map(s => (
          <div key={s.label} className="bg-white rounded-xl border p-4">
            <div className={`text-2xl font-bold ${s.color}`}>{s.value}</div>
            <div className="text-xs text-gray-500 mt-1">{s.label}</div>
          </div>
        ))}
      </div>

      {/* Filters */}
      <div className="flex gap-3 flex-wrap">
        <div className="relative">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
          <input
            className="pl-9 pr-4 py-2 border rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            placeholder="Search QC checks..."
            value={search}
            onChange={e => setSearch(e.target.value)}
          />
        </div>
        <select
          className="px-3 py-2 border rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          value={statusFilter}
          onChange={e => setStatusFilter(e.target.value)}
        >
          <option value="">All Statuses</option>
          <option value="pending">Pending</option>
          <option value="passed">Passed</option>
          <option value="failed">Failed</option>
          <option value="partial">Partial</option>
        </select>
      </div>

      {/* Table */}
      <div className="bg-white rounded-xl border overflow-hidden">
        {isLoading ? (
          <div className="text-center py-12 text-gray-400">Loading...</div>
        ) : list.length === 0 ? (
          <div className="text-center py-12 text-gray-400">No QC checks found.</div>
        ) : (
          <table className="w-full text-sm">
            <thead className="bg-gray-50 border-b">
              <tr>
                {['QC No', 'Product', 'Checked', 'Passed', 'Failed', 'Pass %', 'Inspector', 'Status', 'Actions'].map(h => (
                  <th key={h} className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {list.map((c: any) => {
                const Icon = STATUS_ICONS[c.status] || Clock;
                const pct = c.checked_qty ? Math.round((c.passed_qty / c.checked_qty) * 100) : 0;
                return (
                  <tr key={c.id} className="border-b hover:bg-gray-50">
                    <td className="px-4 py-3 font-mono font-medium">{c.qc_no}</td>
                    <td className="px-4 py-3 font-medium text-gray-900">{c.product_name}</td>
                    <td className="px-4 py-3 text-gray-600">{c.checked_qty}</td>
                    <td className="px-4 py-3 text-green-600 font-medium">{c.passed_qty}</td>
                    <td className="px-4 py-3 text-red-600 font-medium">{c.failed_qty}</td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <div className="w-16 bg-gray-200 rounded-full h-1.5">
                          <div className={`h-1.5 rounded-full ${pct >= 80 ? 'bg-green-500' : 'bg-red-500'}`} style={{ width: `${pct}%` }} />
                        </div>
                        <span className="text-xs text-gray-600">{pct}%</span>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-gray-500">{c.checked_by || '—'}</td>
                    <td className="px-4 py-3">
                      <span className={`inline-flex items-center gap-1 px-2 py-1 rounded-full text-xs font-medium ${STATUS_COLORS[c.status] || 'bg-gray-100 text-gray-600'}`}>
                        <Icon size={12} />
                        {c.status}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <button onClick={() => openEdit(c)} className="text-blue-500 hover:text-blue-700"><Pencil size={15} /></button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      {/* Create/Edit Modal */}
      <Modal open={!!modal} onClose={closeModal} title={modal === 'create' ? 'New QC Check' : 'Edit QC Check'} size="lg">
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <FormField label="QC Number">
              <Input placeholder="Auto-generated" value={form.qc_no} onChange={e => setForm(p => ({ ...p, qc_no: e.target.value }))} />
            </FormField>
            <FormField label="Work Order" required>
              <select className="w-full px-3 py-2.5 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-violet-500 bg-white" value={form.work_order_id} onChange={e => handleWOChange(e.target.value)} required>
                <option value="">— Select Work Order —</option>
                {(wos || []).filter((w: any) => ['in_progress', 'completed'].includes(w.status)).map((w: any) => (
                  <option key={w.id} value={w.id}>{w.wo_no} — {w.product_name}</option>
                ))}
              </select>
            </FormField>
          </div>
          <FormField label="Product Name" required>
            <Input value={form.product_name} onChange={e => setForm(p => ({ ...p, product_name: e.target.value }))} required />
          </FormField>
          <div className="grid grid-cols-3 gap-4">
            <FormField label="Checked Qty">
              <Input type="number" step="0.01" value={form.checked_qty} onChange={e => setForm(p => ({ ...p, checked_qty: e.target.value }))} />
            </FormField>
            <FormField label="Passed Qty">
              <Input type="number" step="0.01" value={form.passed_qty} onChange={e => setForm(p => ({ ...p, passed_qty: e.target.value }))} />
            </FormField>
            <FormField label="Failed Qty">
              <Input type="number" step="0.01" value={form.failed_qty} onChange={e => setForm(p => ({ ...p, failed_qty: e.target.value }))} />
            </FormField>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <FormField label="Status">
              <select className="w-full px-3 py-2.5 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-violet-500 bg-white" value={form.status} onChange={e => setForm(p => ({ ...p, status: e.target.value }))}>
                <option value="pending">Pending</option>
                <option value="passed">Passed</option>
                <option value="failed">Failed</option>
                <option value="partial">Partial</option>
              </select>
            </FormField>
            <FormField label="Inspector / Checked By">
              <Input value={form.checked_by} onChange={e => setForm(p => ({ ...p, checked_by: e.target.value }))} placeholder="Name of inspector" />
            </FormField>
          </div>
          <FormField label="Notes">
            <Textarea value={form.notes} onChange={e => setForm(p => ({ ...p, notes: e.target.value }))} rows={2} />
          </FormField>
          <div className="flex justify-end gap-3 pt-2">
            <Button type="button" variant="secondary" onClick={closeModal}>Cancel</Button>
            <Button type="submit" loading={save.isPending}>
              {modal === 'create' ? 'Create QC Check' : 'Save Changes'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

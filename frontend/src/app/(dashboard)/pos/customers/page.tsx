'use client';

import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api, getErrorMessage } from '@/lib/api';
import toast from 'react-hot-toast';
import { PageHeader } from '@/components/ui/PageHeader';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { Search, Plus, Trophy } from 'lucide-react';

interface Customer {
  id: string;
  name: string;
  phone: string;
  email?: string;
  tier: string;
  points_balance: number;
  total_spent: number;
  visit_count: number;
  last_visit?: string;
}

interface SaleHistory {
  id: string;
  sale_number: string;
  created_at: string;
  total: number;
  points_earned: number;
}

const TIER_COLORS: Record<string, string> = {
  standard: 'bg-gray-100 text-gray-600',
  silver: 'bg-slate-100 text-slate-600',
  gold: 'bg-yellow-100 text-yellow-700',
  platinum: 'bg-purple-100 text-purple-700',
};

export default function POSCustomersPage() {
  const qc = useQueryClient();
  const [search, setSearch] = useState('');
  const [addModal, setAddModal] = useState(false);
  const [historyModal, setHistoryModal] = useState<Customer | null>(null);
  const [addPointsModal, setAddPointsModal] = useState<Customer | null>(null);
  const [form, setForm] = useState({ name: '', phone: '', email: '' });
  const [pointsToAdd, setPointsToAdd] = useState('');
  const [history, setHistory] = useState<SaleHistory[]>([]);

  const { data, isLoading, refetch } = useQuery({
    queryKey: ['pos-customers', search],
    queryFn: () => api.get(`/pos/customers?search=${search}&limit=100`).then(r => r.data),
  });

  const customers: Customer[] = data?.items || data || [];

  // Tier counts
  const counts = { total: customers.length, standard: 0, silver: 0, gold: 0, platinum: 0 };
  customers.forEach(c => { const k = c.tier as keyof typeof counts; if (k in counts) counts[k]++; });

  const createMut = useMutation({
    mutationFn: (payload: typeof form) => api.post('/pos/customers', payload).then(r => r.data),
    onSuccess: () => { toast.success('Customer added!'); setAddModal(false); setForm({ name: '', phone: '', email: '' }); qc.invalidateQueries({ queryKey: ['pos-customers'] }); },
    onError: (e: any) => toast.error(getErrorMessage(e)),
  });

  const addPointsMut = useMutation({
    mutationFn: ({ id, points }: { id: string; points: number }) => api.post(`/pos/customers/${id}/add-points`, { points }).then(r => r.data),
    onSuccess: () => { toast.success('Points added!'); setAddPointsModal(null); setPointsToAdd(''); qc.invalidateQueries({ queryKey: ['pos-customers'] }); },
    onError: (e: any) => toast.error(getErrorMessage(e)),
  });

  const loadHistory = async (customer: Customer) => {
    setHistoryModal(customer);
    try {
      const data = await api.get(`/pos/customers/${customer.id}/history`).then(r => r.data);
      setHistory(data?.items || data || []);
    } catch { setHistory([]); }
  };

  return (
    <div className="p-6 space-y-6">
      <PageHeader
        title="POS Customers"
        subtitle="Loyalty program & customer management"
        actions={<Button variant="primary" size="sm" icon={<Plus size={14} />} onClick={() => setAddModal(true)}>Add Customer</Button>}
      />

      {/* Summary cards */}
      <div className="grid grid-cols-5 gap-4">
        {[
          { label: 'Total', value: counts.total, color: 'text-blue-600', bg: 'bg-blue-50 border-blue-100' },
          { label: 'Standard', value: counts.standard, color: 'text-gray-600', bg: 'bg-gray-50 border-gray-100' },
          { label: 'Silver', value: counts.silver, color: 'text-slate-600', bg: 'bg-slate-50 border-slate-100' },
          { label: 'Gold', value: counts.gold, color: 'text-yellow-600', bg: 'bg-yellow-50 border-yellow-100' },
          { label: 'Platinum', value: counts.platinum, color: 'text-purple-600', bg: 'bg-purple-50 border-purple-100' },
        ].map(card => (
          <div key={card.label} className={`border rounded-2xl p-4 ${card.bg}`}>
            <div className="text-xs text-gray-500 mb-1 capitalize">{card.label}</div>
            <div className={`text-2xl font-bold ${card.color}`}>{card.value}</div>
          </div>
        ))}
      </div>

      {/* Search */}
      <div className="relative max-w-sm">
        <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
        <input
          type="text"
          placeholder="Search customers..."
          value={search}
          onChange={e => setSearch(e.target.value)}
          className="w-full border border-gray-200 rounded-lg pl-9 pr-4 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-violet-500"
        />
      </div>

      {/* Table */}
      <div className="bg-white border border-gray-100 rounded-2xl shadow-sm overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-gray-50 text-xs text-gray-500 uppercase tracking-wide">
            <tr>
              <th className="px-4 py-3 text-left">Name</th>
              <th className="px-4 py-3 text-left">Phone</th>
              <th className="px-4 py-3 text-left">Tier</th>
              <th className="px-4 py-3 text-right">Points</th>
              <th className="px-4 py-3 text-right">Total Spent</th>
              <th className="px-4 py-3 text-right">Visits</th>
              <th className="px-4 py-3 text-left">Last Visit</th>
              <th className="px-4 py-3 text-center">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-50">
            {isLoading ? (
              <tr><td colSpan={8} className="py-12 text-center text-gray-400">Loading...</td></tr>
            ) : customers.length === 0 ? (
              <tr><td colSpan={8} className="py-12 text-center text-gray-400">No customers found</td></tr>
            ) : customers.map(c => (
              <tr key={c.id} className="hover:bg-gray-50 transition-colors">
                <td className="px-4 py-3 font-medium text-gray-900">{c.name}</td>
                <td className="px-4 py-3 text-gray-600">{c.phone}</td>
                <td className="px-4 py-3">
                  <span className={`text-xs font-medium px-2 py-0.5 rounded-full capitalize ${TIER_COLORS[c.tier] || TIER_COLORS.standard}`}>
                    {c.tier}
                  </span>
                </td>
                <td className="px-4 py-3 text-right font-medium text-amber-600">
                  <span className="inline-flex items-center gap-1"><Trophy size={12} /> {(c.points_balance || 0).toLocaleString()}</span>
                </td>
                <td className="px-4 py-3 text-right text-gray-700">PKR {(c.total_spent || 0).toLocaleString()}</td>
                <td className="px-4 py-3 text-right text-gray-600">{c.visit_count || 0}</td>
                <td className="px-4 py-3 text-gray-500 text-xs">{c.last_visit ? new Date(c.last_visit).toLocaleDateString() : '—'}</td>
                <td className="px-4 py-3">
                  <div className="flex items-center justify-center gap-2">
                    <button
                      onClick={() => { setAddPointsModal(c); setPointsToAdd(''); }}
                      className="text-xs text-violet-600 hover:text-violet-700 font-medium"
                    >
                      + Points
                    </button>
                    <button
                      onClick={() => loadHistory(c)}
                      className="text-xs text-blue-600 hover:text-blue-700 font-medium"
                    >
                      History
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Add Customer Modal */}
      <Modal
        open={addModal}
        onClose={() => setAddModal(false)}
        title="Add Customer"
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setAddModal(false)}>Cancel</Button>
            <Button variant="primary" loading={createMut.isPending} onClick={() => createMut.mutate(form)}>Add Customer</Button>
          </div>
        }
      >
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Name <span className="text-red-500">*</span></label>
            <input type="text" value={form.name} onChange={e => setForm(p => ({ ...p, name: e.target.value }))} placeholder="Full name" className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-violet-500" />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Phone <span className="text-red-500">*</span></label>
            <input type="tel" value={form.phone} onChange={e => setForm(p => ({ ...p, phone: e.target.value }))} placeholder="03XX-XXXXXXX" className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-violet-500" />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Email <span className="text-gray-400 font-normal">(optional)</span></label>
            <input type="email" value={form.email} onChange={e => setForm(p => ({ ...p, email: e.target.value }))} placeholder="email@example.com" className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-violet-500" />
          </div>
        </div>
      </Modal>

      {/* Add Points Modal */}
      <Modal
        open={!!addPointsModal}
        onClose={() => setAddPointsModal(null)}
        title={`Add Points — ${addPointsModal?.name}`}
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setAddPointsModal(null)}>Cancel</Button>
            <Button variant="primary" loading={addPointsMut.isPending} onClick={() => addPointsMut.mutate({ id: addPointsModal!.id, points: parseInt(pointsToAdd) || 0 })}>Add Points</Button>
          </div>
        }
      >
        <p className="text-sm text-gray-500 mb-4">Current balance: <strong className="text-amber-600">{addPointsModal?.points_balance || 0} pts</strong></p>
        <label className="block text-sm font-medium text-gray-700 mb-1">Points to Add</label>
        <input type="number" min={1} value={pointsToAdd} onChange={e => setPointsToAdd(e.target.value)} placeholder="0" className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-violet-500" autoFocus />
      </Modal>

      {/* History Modal */}
      <Modal
        open={!!historyModal}
        onClose={() => { setHistoryModal(null); setHistory([]); }}
        title={`Purchase History — ${historyModal?.name}`}
        size="lg"
      >
        {history.length === 0 ? (
          <div className="text-center text-gray-400 py-8">No purchase history found</div>
        ) : (
          <table className="w-full text-sm">
            <thead className="text-xs text-gray-500 uppercase tracking-wide border-b border-gray-100">
              <tr>
                <th className="pb-2 text-left">Date</th>
                <th className="pb-2 text-left">Sale #</th>
                <th className="pb-2 text-right">Amount</th>
                <th className="pb-2 text-right">Points Earned</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {history.map(h => (
                <tr key={h.id} className="hover:bg-gray-50">
                  <td className="py-2 text-gray-500">{new Date(h.created_at).toLocaleDateString()}</td>
                  <td className="py-2 font-medium text-gray-900">{h.sale_number}</td>
                  <td className="py-2 text-right text-gray-700">PKR {(h.total || 0).toLocaleString()}</td>
                  <td className="py-2 text-right text-amber-600 font-medium">+{h.points_earned || 0}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Modal>
    </div>
  );
}

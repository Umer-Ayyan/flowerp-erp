'use client';

import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { Package, Plus, AlertTriangle, X, ArrowUpDown } from 'lucide-react';

type Batch = {
  id: string;
  batch_number: string;
  product_name: string;
  category: string;
  quantity: number;
  remaining_quantity: number;
  unit: string;
  manufacture_date: string;
  expiry_date: string;
  purchase_price: number;
  sale_price: number;
  location: string | null;
  temperature_requirement: string | null;
  status: string;
  days_left: number | null;
};

const TABS = ['all', 'active', 'expiring', 'recalled', 'expired'] as const;
type Tab = typeof TABS[number];

function expiryBadge(days: number | null, status: string) {
  if (status === 'recalled') return <span className="px-2 py-0.5 rounded text-xs bg-rose-900/40 text-rose-300">Recalled</span>;
  if (status === 'expired' || (days !== null && days < 0)) return <span className="px-2 py-0.5 rounded text-xs bg-gray-100 text-gray-400">Expired</span>;
  if (days === null) return <span className="px-2 py-0.5 rounded text-xs bg-gray-100 text-gray-400">—</span>;
  if (days <= 30) return <span className="px-2 py-0.5 rounded text-xs bg-red-900/40 text-red-300 font-semibold">{days}d ⚠</span>;
  if (days <= 60) return <span className="px-2 py-0.5 rounded text-xs bg-orange-900/40 text-orange-300">{days}d</span>;
  if (days <= 90) return <span className="px-2 py-0.5 rounded text-xs bg-yellow-900/40 text-yellow-300">{days}d</span>;
  return <span className="px-2 py-0.5 rounded text-xs bg-green-900/40 text-green-300">{days}d</span>;
}

function statusBadge(status: string) {
  const map: Record<string, string> = {
    active: 'bg-green-900/30 text-green-300',
    recalled: 'bg-rose-900/30 text-rose-300',
    expired: 'bg-gray-100 text-gray-400',
    depleted: 'bg-gray-100 text-slate-300',
  };
  return (
    <span className={`px-2 py-0.5 rounded text-xs capitalize ${map[status] || 'bg-gray-100 text-slate-300'}`}>
      {status}
    </span>
  );
}

const EMPTY_FORM = {
  batch_number: '',
  product_name: '',
  category: 'tablet',
  quantity: '',
  unit: 'strips',
  manufacture_date: '',
  expiry_date: '',
  purchase_price: '',
  sale_price: '',
  location: '',
  temperature_requirement: '',
  status: 'active',
};

const RECALL_EMPTY = { reason: '', quantity_recalled: '', notes: '' };

export default function BatchesPage() {
  const qc = useQueryClient();
  const [tab, setTab] = useState<Tab>('all');
  const [showAdd, setShowAdd] = useState(false);
  const [form, setForm] = useState({ ...EMPTY_FORM });
  const [recallBatch, setRecallBatch] = useState<Batch | null>(null);
  const [recallForm, setRecallForm] = useState({ ...RECALL_EMPTY });

  const { data, isLoading } = useQuery({
    queryKey: ['pharma-batches'],
    queryFn: () => api.get('/pharma/batches'),
  });

  const batches: Batch[] = data?.data || [];

  const filtered = batches.filter((b) => {
    if (tab === 'all') return true;
    if (tab === 'active') return b.status === 'active';
    if (tab === 'expiring') return b.status === 'active' && b.days_left !== null && b.days_left <= 90 && b.days_left >= 0;
    if (tab === 'recalled') return b.status === 'recalled';
    if (tab === 'expired') return b.status === 'expired' || (b.days_left !== null && b.days_left < 0);
    return true;
  });

  const createMut = useMutation({
    mutationFn: (d: object) => api.post('/pharma/batches', d),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['pharma-batches'] }); setShowAdd(false); setForm({ ...EMPTY_FORM }); },
  });

  const recallMut = useMutation({
    mutationFn: ({ id, d }: { id: string; d: object }) => api.post(`/pharma/batches/${id}/recall`, d),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['pharma-batches'] }); setRecallBatch(null); setRecallForm({ ...RECALL_EMPTY }); },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    createMut.mutate(form);
  };

  const handleRecall = (e: React.FormEvent) => {
    e.preventDefault();
    if (!recallBatch) return;
    recallMut.mutate({ id: recallBatch.id, d: recallForm });
  };

  return (
    <div className="p-6 space-y-5">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-[#101828] flex items-center gap-2">
            <Package size={22} className="text-violet-400" /> Batch / Lot Tracking
          </h1>
          <p className="text-slate-400 text-sm mt-1">FEFO-driven inventory with expiry management</p>
        </div>
        <button
          onClick={() => setShowAdd(true)}
          className="flex items-center gap-2 px-4 py-2 bg-violet-600 hover:bg-violet-500 text-white text-sm rounded-lg transition-colors"
        >
          <Plus size={15} /> Add Batch
        </button>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 bg-white border border-gray-200 rounded-lg p-1 w-fit">
        {TABS.map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`px-3 py-1.5 rounded text-sm capitalize transition-colors ${
              tab === t ? 'bg-violet-600 text-white' : 'text-slate-400 hover:text-white'
            }`}
          >
            {t === 'expiring' ? 'Expiring Soon' : t}
          </button>
        ))}
      </div>

      {/* FEFO Banner */}
      {tab === 'expiring' && filtered.length > 0 && (
        <div className="flex items-center gap-2 bg-orange-900/30 border border-orange-500/30 rounded-lg px-4 py-2 text-orange-300 text-sm">
          <ArrowUpDown size={14} /> <strong>FEFO:</strong> Batches are sorted by expiry date — use earliest expiring stock first.
        </div>
      )}

      {/* Table */}
      <div className="bg-white border border-gray-200 rounded-xl overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-white">
            <tr className="text-slate-400 text-xs">
              <th className="text-left px-4 py-3">Batch #</th>
              <th className="text-left px-4 py-3">Product</th>
              <th className="text-left px-4 py-3">Category</th>
              <th className="text-right px-4 py-3">Qty Remaining</th>
              <th className="text-left px-4 py-3">Mfg Date</th>
              <th className="text-left px-4 py-3">Expiry Date</th>
              <th className="text-left px-4 py-3">Days Left</th>
              <th className="text-left px-4 py-3">Status</th>
              <th className="text-left px-4 py-3">Temp Req.</th>
              <th className="text-left px-4 py-3">Actions</th>
            </tr>
          </thead>
          <tbody>
            {isLoading ? (
              <tr><td colSpan={10} className="text-center py-8 text-slate-500">Loading...</td></tr>
            ) : filtered.length === 0 ? (
              <tr><td colSpan={10} className="text-center py-8 text-slate-500">No batches found</td></tr>
            ) : (
              filtered.map((b) => (
                <tr key={b.id} className="border-t border-gray-200 hover:bg-gray-50 transition-colors">
                  <td className="px-4 py-3 text-violet-300 font-mono text-xs">{b.batch_number}</td>
                  <td className="px-4 py-3 text-[#101828] font-medium">{b.product_name}</td>
                  <td className="px-4 py-3">
                    <span className="px-2 py-0.5 rounded text-xs bg-gray-100 text-slate-300 capitalize">{b.category}</span>
                  </td>
                  <td className="px-4 py-3 text-right text-[#101828]">{b.remaining_quantity.toLocaleString()} <span className="text-slate-400 text-xs">{b.unit}</span></td>
                  <td className="px-4 py-3 text-slate-400 text-xs">{b.manufacture_date}</td>
                  <td className="px-4 py-3 text-slate-300 text-xs">{b.expiry_date}</td>
                  <td className="px-4 py-3">{expiryBadge(b.days_left, b.status)}</td>
                  <td className="px-4 py-3">{statusBadge(b.status)}</td>
                  <td className="px-4 py-3 text-slate-400 text-xs">{b.temperature_requirement || '—'}</td>
                  <td className="px-4 py-3">
                    {b.status === 'active' && (
                      <button
                        onClick={() => { setRecallBatch(b); setRecallForm({ ...RECALL_EMPTY, quantity_recalled: String(b.remaining_quantity) }); }}
                        className="text-xs px-2 py-1 bg-rose-900/40 hover:bg-rose-800/50 text-rose-300 rounded transition-colors"
                      >
                        Recall
                      </button>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Add Batch Modal */}
      {showAdd && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4">
          <div className="bg-white border border-gray-200 rounded-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between p-5 border-b border-gray-200">
              <h2 className="text-[#101828] font-semibold text-lg">Add New Batch / Lot</h2>
              <button onClick={() => setShowAdd(false)} className="text-slate-400 hover:text-[#101828]"><X size={18} /></button>
            </div>
            <form onSubmit={handleSubmit} className="p-5 space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-slate-400 text-xs mb-1 block">Batch Number *</label>
                  <input required value={form.batch_number} onChange={e => setForm(f => ({ ...f, batch_number: e.target.value }))}
                    className="w-full bg-white border border-gray-200 rounded-lg px-3 py-2 text-[#101828] text-sm focus:outline-none focus:border-violet-500" />
                </div>
                <div>
                  <label className="text-slate-400 text-xs mb-1 block">Product Name *</label>
                  <input required value={form.product_name} onChange={e => setForm(f => ({ ...f, product_name: e.target.value }))}
                    className="w-full bg-white border border-gray-200 rounded-lg px-3 py-2 text-[#101828] text-sm focus:outline-none focus:border-violet-500" />
                </div>
                <div>
                  <label className="text-slate-400 text-xs mb-1 block">Category</label>
                  <select value={form.category} onChange={e => setForm(f => ({ ...f, category: e.target.value }))}
                    className="w-full bg-white border border-gray-200 rounded-lg px-3 py-2 text-[#101828] text-sm focus:outline-none focus:border-violet-500">
                    {['tablet', 'syrup', 'injection', 'capsule', 'cream', 'ointment', 'drops', 'inhaler', 'powder', 'other'].map(c => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="text-slate-400 text-xs mb-1 block">Unit</label>
                  <select value={form.unit} onChange={e => setForm(f => ({ ...f, unit: e.target.value }))}
                    className="w-full bg-white border border-gray-200 rounded-lg px-3 py-2 text-[#101828] text-sm focus:outline-none focus:border-violet-500">
                    {['strips', 'bottles', 'vials', 'tubes', 'sachets', 'ampoules', 'units'].map(u => (
                      <option key={u} value={u}>{u}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="text-slate-400 text-xs mb-1 block">Quantity *</label>
                  <input required type="number" value={form.quantity} onChange={e => setForm(f => ({ ...f, quantity: e.target.value }))}
                    className="w-full bg-white border border-gray-200 rounded-lg px-3 py-2 text-[#101828] text-sm focus:outline-none focus:border-violet-500" />
                </div>
                <div>
                  <label className="text-slate-400 text-xs mb-1 block">Manufacture Date *</label>
                  <input required type="date" value={form.manufacture_date} onChange={e => setForm(f => ({ ...f, manufacture_date: e.target.value }))}
                    className="w-full bg-white border border-gray-200 rounded-lg px-3 py-2 text-[#101828] text-sm focus:outline-none focus:border-violet-500" />
                </div>
                <div>
                  <label className="text-slate-400 text-xs mb-1 block">Expiry Date *</label>
                  <input required type="date" value={form.expiry_date} onChange={e => setForm(f => ({ ...f, expiry_date: e.target.value }))}
                    className="w-full bg-white border border-gray-200 rounded-lg px-3 py-2 text-[#101828] text-sm focus:outline-none focus:border-violet-500" />
                </div>
                <div>
                  <label className="text-slate-400 text-xs mb-1 block">Purchase Price</label>
                  <input type="number" value={form.purchase_price} onChange={e => setForm(f => ({ ...f, purchase_price: e.target.value }))}
                    className="w-full bg-white border border-gray-200 rounded-lg px-3 py-2 text-[#101828] text-sm focus:outline-none focus:border-violet-500" />
                </div>
                <div>
                  <label className="text-slate-400 text-xs mb-1 block">Sale Price</label>
                  <input type="number" value={form.sale_price} onChange={e => setForm(f => ({ ...f, sale_price: e.target.value }))}
                    className="w-full bg-white border border-gray-200 rounded-lg px-3 py-2 text-[#101828] text-sm focus:outline-none focus:border-violet-500" />
                </div>
                <div>
                  <label className="text-slate-400 text-xs mb-1 block">Location</label>
                  <input value={form.location} onChange={e => setForm(f => ({ ...f, location: e.target.value }))}
                    placeholder="e.g. Warehouse A, Shelf 3"
                    className="w-full bg-white border border-gray-200 rounded-lg px-3 py-2 text-[#101828] text-sm focus:outline-none focus:border-violet-500" />
                </div>
                <div>
                  <label className="text-slate-400 text-xs mb-1 block">Temperature Requirement</label>
                  <select value={form.temperature_requirement} onChange={e => setForm(f => ({ ...f, temperature_requirement: e.target.value }))}
                    className="w-full bg-white border border-gray-200 rounded-lg px-3 py-2 text-[#101828] text-sm focus:outline-none focus:border-violet-500">
                    <option value="">None specified</option>
                    <option value="room_temp">Room Temperature (15-25°C)</option>
                    <option value="refrigerated">Refrigerated (2-8°C)</option>
                    <option value="frozen">Frozen (-20°C or below)</option>
                  </select>
                </div>
              </div>
              <div className="flex justify-end gap-3 pt-2">
                <button type="button" onClick={() => setShowAdd(false)} className="px-4 py-2 text-slate-400 hover:text-[#101828] text-sm">Cancel</button>
                <button type="submit" disabled={createMut.isPending}
                  className="px-5 py-2 bg-violet-600 hover:bg-violet-500 text-white text-sm rounded-lg transition-colors disabled:opacity-50">
                  {createMut.isPending ? 'Saving...' : 'Add Batch'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Recall Modal */}
      {recallBatch && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4">
          <div className="bg-white border border-gray-200 rounded-2xl w-full max-w-md">
            <div className="flex items-center justify-between p-5 border-b border-gray-200">
              <h2 className="text-[#101828] font-semibold flex items-center gap-2">
                <AlertTriangle size={16} className="text-rose-400" /> Initiate Recall
              </h2>
              <button onClick={() => setRecallBatch(null)} className="text-slate-400 hover:text-[#101828]"><X size={18} /></button>
            </div>
            <form onSubmit={handleRecall} className="p-5 space-y-4">
              <div className="bg-rose-900/20 border border-rose-500/20 rounded-lg p-3 text-sm">
                <div className="text-rose-300 font-medium">{recallBatch.product_name}</div>
                <div className="text-slate-400 text-xs">Batch: {recallBatch.batch_number}</div>
              </div>
              <div>
                <label className="text-slate-400 text-xs mb-1 block">Recall Reason *</label>
                <textarea required value={recallForm.reason} onChange={e => setRecallForm(f => ({ ...f, reason: e.target.value }))}
                  rows={3} className="w-full bg-white border border-gray-200 rounded-lg px-3 py-2 text-[#101828] text-sm focus:outline-none focus:border-violet-500" />
              </div>
              <div>
                <label className="text-slate-400 text-xs mb-1 block">Quantity to Recall</label>
                <input type="number" value={recallForm.quantity_recalled} onChange={e => setRecallForm(f => ({ ...f, quantity_recalled: e.target.value }))}
                  className="w-full bg-white border border-gray-200 rounded-lg px-3 py-2 text-[#101828] text-sm focus:outline-none focus:border-violet-500" />
              </div>
              <div>
                <label className="text-slate-400 text-xs mb-1 block">Notes</label>
                <input value={recallForm.notes} onChange={e => setRecallForm(f => ({ ...f, notes: e.target.value }))}
                  className="w-full bg-white border border-gray-200 rounded-lg px-3 py-2 text-[#101828] text-sm focus:outline-none focus:border-violet-500" />
              </div>
              <div className="flex justify-end gap-3 pt-2">
                <button type="button" onClick={() => setRecallBatch(null)} className="px-4 py-2 text-slate-400 hover:text-[#101828] text-sm">Cancel</button>
                <button type="submit" disabled={recallMut.isPending}
                  className="px-5 py-2 bg-rose-600 hover:bg-rose-500 text-[#101828] text-sm rounded-lg transition-colors disabled:opacity-50">
                  {recallMut.isPending ? 'Processing...' : 'Confirm Recall'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

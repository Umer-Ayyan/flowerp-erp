'use client';

import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { Thermometer, Plus, X, AlertTriangle } from 'lucide-react';

type ColdLog = {
  id: string;
  batch_lot_id: string;
  batch_number: string | null;
  product_name: string | null;
  recorded_at: string;
  temperature_celsius: number;
  humidity_percent: number | null;
  location: string;
  status: string;
  notes: string | null;
};

function statusBadge(status: string) {
  const map: Record<string, { cls: string; label: string }> = {
    normal: { cls: 'bg-green-900/30 text-green-300', label: 'Normal' },
    warning: { cls: 'bg-yellow-900/30 text-yellow-300', label: 'Warning' },
    critical: { cls: 'bg-red-900/30 text-red-300', label: 'Critical' },
  };
  const s = map[status] || { cls: 'bg-gray-100 text-slate-300', label: status };
  return <span className={`px-2 py-0.5 rounded text-xs font-medium ${s.cls}`}>{s.label}</span>;
}

function tempColor(temp: number, tempReq?: string | null) {
  // Basic heuristic: if > 8 and product needs refrigeration = warning
  if (temp > 30) return 'text-red-400';
  if (temp > 25) return 'text-orange-400';
  if (temp < 0) return 'text-blue-400';
  return 'text-[#101828]';
}

const EMPTY_FORM = {
  batch_lot_id: '',
  batch_number: '',
  product_name: '',
  recorded_at: new Date().toISOString().slice(0, 16),
  temperature_celsius: '',
  humidity_percent: '',
  location: '',
  status: 'normal',
  notes: '',
};

export default function ColdChainPage() {
  const qc = useQueryClient();
  const [showAdd, setShowAdd] = useState(false);
  const [form, setForm] = useState({ ...EMPTY_FORM });

  const { data, isLoading } = useQuery({
    queryKey: ['pharma-cold-chain'],
    queryFn: () => api.get('/pharma/cold-chain'),
  });

  const logs: ColdLog[] = data?.data || [];

  // Check for critical in last 24h
  const now = new Date();
  const criticalRecent = logs.filter(l => {
    const recorded = new Date(l.recorded_at);
    const diffHours = (now.getTime() - recorded.getTime()) / 1000 / 3600;
    return diffHours <= 24 && l.status === 'critical';
  });

  const createMut = useMutation({
    mutationFn: (d: object) => api.post('/pharma/cold-chain', d),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['pharma-cold-chain'] }); setShowAdd(false); setForm({ ...EMPTY_FORM }); },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    createMut.mutate({
      ...form,
      temperature_celsius: parseFloat(form.temperature_celsius),
      humidity_percent: form.humidity_percent ? parseFloat(form.humidity_percent) : null,
    });
  };

  return (
    <div className="p-6 space-y-5">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-[#101828] flex items-center gap-2">
            <Thermometer size={22} className="text-cyan-400" /> Cold Chain Monitoring
          </h1>
          <p className="text-slate-400 text-sm mt-1">Temperature &amp; humidity logs for cold storage compliance</p>
        </div>
        <button onClick={() => setShowAdd(true)}
          className="flex items-center gap-2 px-4 py-2 bg-violet-600 hover:bg-violet-500 text-white text-sm rounded-lg transition-colors">
          <Plus size={15} /> Log Reading
        </button>
      </div>

      {/* Critical Alert */}
      {criticalRecent.length > 0 && (
        <div className="flex items-start gap-3 bg-red-900/20 border border-red-500/30 rounded-xl p-4">
          <AlertTriangle className="text-red-400 mt-0.5 flex-shrink-0" size={18} />
          <div>
            <div className="text-red-300 font-semibold text-sm">Critical Temperature Alert</div>
            <div className="text-slate-400 text-xs mt-1">
              {criticalRecent.length} critical reading{criticalRecent.length > 1 ? 's' : ''} detected in the last 24 hours.
              Immediate action required.
            </div>
            <div className="mt-2 space-y-1">
              {criticalRecent.map(l => (
                <div key={l.id} className="text-xs text-red-200">
                  • {l.product_name || l.batch_number || 'Unknown'} @ {l.location} — {l.temperature_celsius}°C
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Stats */}
      <div className="flex gap-4">
        {[
          { label: 'Total Readings', value: logs.length, color: 'text-[#101828]' },
          { label: 'Normal', value: logs.filter(l => l.status === 'normal').length, color: 'text-green-400' },
          { label: 'Warning', value: logs.filter(l => l.status === 'warning').length, color: 'text-yellow-400' },
          { label: 'Critical', value: logs.filter(l => l.status === 'critical').length, color: 'text-red-400' },
        ].map(s => (
          <div key={s.label} className="bg-white border border-gray-200 rounded-lg px-4 py-2 text-center">
            <div className={`text-xl font-bold ${s.color}`}>{s.value}</div>
            <div className="text-slate-400 text-xs">{s.label}</div>
          </div>
        ))}
      </div>

      {/* Table */}
      <div className="bg-white border border-gray-200 rounded-xl overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-white">
            <tr className="text-slate-400 text-xs">
              <th className="text-left px-4 py-3">Batch / Product</th>
              <th className="text-left px-4 py-3">Location</th>
              <th className="text-right px-4 py-3">Temp (°C)</th>
              <th className="text-right px-4 py-3">Humidity (%)</th>
              <th className="text-left px-4 py-3">Recorded At</th>
              <th className="text-left px-4 py-3">Status</th>
              <th className="text-left px-4 py-3">Notes</th>
            </tr>
          </thead>
          <tbody>
            {isLoading ? (
              <tr><td colSpan={7} className="text-center py-8 text-slate-500">Loading...</td></tr>
            ) : logs.length === 0 ? (
              <tr><td colSpan={7} className="text-center py-8 text-slate-500">No temperature logs recorded</td></tr>
            ) : (
              logs.map(l => (
                <tr key={l.id} className={`border-t border-gray-200 hover:bg-gray-50 transition-colors ${l.status === 'critical' ? 'bg-red-900/10' : ''}`}>
                  <td className="px-4 py-3">
                    <div className="text-[#101828] text-sm">{l.product_name || '—'}</div>
                    {l.batch_number && <div className="text-violet-300 font-mono text-xs">{l.batch_number}</div>}
                  </td>
                  <td className="px-4 py-3 text-slate-300 text-xs">{l.location}</td>
                  <td className={`px-4 py-3 text-right font-semibold ${tempColor(l.temperature_celsius)}`}>
                    {l.temperature_celsius.toFixed(1)}°C
                  </td>
                  <td className="px-4 py-3 text-right text-slate-300">
                    {l.humidity_percent !== null ? `${l.humidity_percent.toFixed(1)}%` : '—'}
                  </td>
                  <td className="px-4 py-3 text-slate-400 text-xs">
                    {new Date(l.recorded_at).toLocaleString()}
                  </td>
                  <td className="px-4 py-3">{statusBadge(l.status)}</td>
                  <td className="px-4 py-3 text-slate-400 text-xs max-w-[160px] truncate">{l.notes || '—'}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Modal */}
      {showAdd && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4">
          <div className="bg-white border border-gray-200 rounded-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between p-5 border-b border-gray-200">
              <h2 className="text-[#101828] font-semibold text-lg">Log Temperature Reading</h2>
              <button onClick={() => setShowAdd(false)} className="text-slate-400 hover:text-[#101828]"><X size={18} /></button>
            </div>
            <form onSubmit={handleSubmit} className="p-5 space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-slate-400 text-xs mb-1 block">Batch # (display)</label>
                  <input value={form.batch_number} onChange={e => setForm(f => ({ ...f, batch_number: e.target.value }))}
                    className="w-full bg-white border border-gray-200 rounded-lg px-3 py-2 text-[#101828] text-sm focus:outline-none focus:border-violet-500" />
                </div>
                <div>
                  <label className="text-slate-400 text-xs mb-1 block">Product Name</label>
                  <input value={form.product_name} onChange={e => setForm(f => ({ ...f, product_name: e.target.value }))}
                    className="w-full bg-white border border-gray-200 rounded-lg px-3 py-2 text-[#101828] text-sm focus:outline-none focus:border-violet-500" />
                </div>
                <div className="col-span-2">
                  <label className="text-slate-400 text-xs mb-1 block">Batch Lot ID (UUID) *</label>
                  <input required value={form.batch_lot_id} onChange={e => setForm(f => ({ ...f, batch_lot_id: e.target.value }))}
                    placeholder="UUID of batch lot"
                    className="w-full bg-white border border-gray-200 rounded-lg px-3 py-2 text-[#101828] text-sm focus:outline-none focus:border-violet-500" />
                </div>
                <div>
                  <label className="text-slate-400 text-xs mb-1 block">Temperature (°C) *</label>
                  <input required type="number" step="0.1" value={form.temperature_celsius}
                    onChange={e => setForm(f => ({ ...f, temperature_celsius: e.target.value }))}
                    className="w-full bg-white border border-gray-200 rounded-lg px-3 py-2 text-[#101828] text-sm focus:outline-none focus:border-violet-500" />
                </div>
                <div>
                  <label className="text-slate-400 text-xs mb-1 block">Humidity (%)</label>
                  <input type="number" step="0.1" value={form.humidity_percent}
                    onChange={e => setForm(f => ({ ...f, humidity_percent: e.target.value }))}
                    className="w-full bg-white border border-gray-200 rounded-lg px-3 py-2 text-[#101828] text-sm focus:outline-none focus:border-violet-500" />
                </div>
                <div>
                  <label className="text-slate-400 text-xs mb-1 block">Location *</label>
                  <input required value={form.location} onChange={e => setForm(f => ({ ...f, location: e.target.value }))}
                    placeholder="e.g. Cold Room A, Fridge 2"
                    className="w-full bg-white border border-gray-200 rounded-lg px-3 py-2 text-[#101828] text-sm focus:outline-none focus:border-violet-500" />
                </div>
                <div>
                  <label className="text-slate-400 text-xs mb-1 block">Status</label>
                  <select value={form.status} onChange={e => setForm(f => ({ ...f, status: e.target.value }))}
                    className="w-full bg-white border border-gray-200 rounded-lg px-3 py-2 text-[#101828] text-sm focus:outline-none focus:border-violet-500">
                    <option value="normal">Normal</option>
                    <option value="warning">Warning</option>
                    <option value="critical">Critical</option>
                  </select>
                </div>
                <div>
                  <label className="text-slate-400 text-xs mb-1 block">Recorded At</label>
                  <input type="datetime-local" value={form.recorded_at}
                    onChange={e => setForm(f => ({ ...f, recorded_at: e.target.value }))}
                    className="w-full bg-white border border-gray-200 rounded-lg px-3 py-2 text-[#101828] text-sm focus:outline-none focus:border-violet-500" />
                </div>
                <div className="col-span-2">
                  <label className="text-slate-400 text-xs mb-1 block">Notes</label>
                  <textarea value={form.notes} onChange={e => setForm(f => ({ ...f, notes: e.target.value }))}
                    rows={2} className="w-full bg-white border border-gray-200 rounded-lg px-3 py-2 text-[#101828] text-sm focus:outline-none focus:border-violet-500" />
                </div>
              </div>
              <div className="flex justify-end gap-3 pt-2">
                <button type="button" onClick={() => setShowAdd(false)} className="px-4 py-2 text-slate-400 hover:text-[#101828] text-sm">Cancel</button>
                <button type="submit" disabled={createMut.isPending}
                  className="px-5 py-2 bg-violet-600 hover:bg-violet-500 text-white text-sm rounded-lg transition-colors disabled:opacity-50">
                  {createMut.isPending ? 'Saving...' : 'Log Reading'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

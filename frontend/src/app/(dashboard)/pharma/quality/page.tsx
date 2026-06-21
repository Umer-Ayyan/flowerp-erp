'use client';

import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { CheckCircle2, Plus, X, XCircle, AlertTriangle } from 'lucide-react';

type QC = {
  id: string;
  batch_lot_id: string;
  batch_number: string | null;
  product_name: string | null;
  check_date: string;
  checked_by: string;
  parameters: string;
  result: string;
  remarks: string | null;
  action_taken: string | null;
};

const EMPTY_FORM = {
  batch_lot_id: '',
  batch_number: '',
  product_name: '',
  check_date: new Date().toISOString().split('T')[0],
  checked_by: '',
  parameters: '{}',
  result: 'pass',
  remarks: '',
  action_taken: '',
};

function resultBadge(result: string) {
  if (result === 'pass') return (
    <span className="flex items-center gap-1 text-xs font-medium text-green-300 bg-green-900/30 px-2 py-0.5 rounded">
      <CheckCircle2 size={11} /> Pass
    </span>
  );
  if (result === 'fail') return (
    <span className="flex items-center gap-1 text-xs font-medium text-red-300 bg-red-900/30 px-2 py-0.5 rounded">
      <XCircle size={11} /> Fail
    </span>
  );
  return (
    <span className="flex items-center gap-1 text-xs font-medium text-yellow-300 bg-yellow-900/30 px-2 py-0.5 rounded">
      <AlertTriangle size={11} /> Conditional
    </span>
  );
}

export default function QualityPage() {
  const qcClient = useQueryClient();
  const [showAdd, setShowAdd] = useState(false);
  const [form, setForm] = useState({ ...EMPTY_FORM });

  const { data, isLoading } = useQuery({
    queryKey: ['pharma-qc'],
    queryFn: () => api.get('/pharma/quality-checks'),
  });

  const checks: QC[] = data?.data || [];

  const createMut = useMutation({
    mutationFn: (d: object) => api.post('/pharma/quality-checks', d),
    onSuccess: () => { qcClient.invalidateQueries({ queryKey: ['pharma-qc'] }); setShowAdd(false); setForm({ ...EMPTY_FORM }); },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    createMut.mutate(form);
  };

  return (
    <div className="p-6 space-y-5">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white flex items-center gap-2">
            <CheckCircle2 size={22} className="text-green-400" /> Quality Control
          </h1>
          <p className="text-slate-400 text-sm mt-1">QC records, test parameters &amp; compliance tracking</p>
        </div>
        <button onClick={() => setShowAdd(true)}
          className="flex items-center gap-2 px-4 py-2 bg-violet-600 hover:bg-violet-500 text-white text-sm rounded-lg transition-colors">
          <Plus size={15} /> Add QC Record
        </button>
      </div>

      {/* Stats Bar */}
      <div className="flex gap-4">
        {[
          { label: 'Total Checks', value: checks.length, color: 'text-white' },
          { label: 'Passed', value: checks.filter(q => q.result === 'pass').length, color: 'text-green-400' },
          { label: 'Failed', value: checks.filter(q => q.result === 'fail').length, color: 'text-red-400' },
          { label: 'Conditional', value: checks.filter(q => q.result === 'conditional').length, color: 'text-yellow-400' },
        ].map(s => (
          <div key={s.label} className="bg-slate-800/50 border border-white/10 rounded-lg px-4 py-2 text-center">
            <div className={`text-xl font-bold ${s.color}`}>{s.value}</div>
            <div className="text-slate-400 text-xs">{s.label}</div>
          </div>
        ))}
      </div>

      {/* Table */}
      <div className="bg-slate-800/50 border border-white/10 rounded-xl overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-slate-900/50">
            <tr className="text-slate-400 text-xs">
              <th className="text-left px-4 py-3">Batch #</th>
              <th className="text-left px-4 py-3">Product</th>
              <th className="text-left px-4 py-3">Check Date</th>
              <th className="text-left px-4 py-3">Checked By</th>
              <th className="text-left px-4 py-3">Result</th>
              <th className="text-left px-4 py-3">Remarks</th>
              <th className="text-left px-4 py-3">Action Taken</th>
            </tr>
          </thead>
          <tbody>
            {isLoading ? (
              <tr><td colSpan={7} className="text-center py-8 text-slate-500">Loading...</td></tr>
            ) : checks.length === 0 ? (
              <tr><td colSpan={7} className="text-center py-8 text-slate-500">No quality checks recorded</td></tr>
            ) : (
              checks.map(q => (
                <tr key={q.id} className="border-t border-white/5 hover:bg-white/5 transition-colors">
                  <td className="px-4 py-3 text-violet-300 font-mono text-xs">{q.batch_number || '—'}</td>
                  <td className="px-4 py-3 text-white">{q.product_name || '—'}</td>
                  <td className="px-4 py-3 text-slate-400 text-xs">{q.check_date}</td>
                  <td className="px-4 py-3 text-slate-300 text-xs">{q.checked_by}</td>
                  <td className="px-4 py-3">{resultBadge(q.result)}</td>
                  <td className="px-4 py-3 text-slate-400 text-xs max-w-[200px] truncate">{q.remarks || '—'}</td>
                  <td className="px-4 py-3 text-slate-400 text-xs max-w-[200px] truncate">{q.action_taken || '—'}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Modal */}
      {showAdd && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4">
          <div className="bg-slate-900 border border-white/15 rounded-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between p-5 border-b border-white/10">
              <h2 className="text-white font-semibold text-lg">Add QC Record</h2>
              <button onClick={() => setShowAdd(false)} className="text-slate-400 hover:text-white"><X size={18} /></button>
            </div>
            <form onSubmit={handleSubmit} className="p-5 space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-slate-400 text-xs mb-1 block">Batch # (display)</label>
                  <input value={form.batch_number} onChange={e => setForm(f => ({ ...f, batch_number: e.target.value }))}
                    placeholder="Batch number for display"
                    className="w-full bg-slate-800 border border-white/10 rounded-lg px-3 py-2 text-white text-sm focus:outline-none focus:border-violet-500" />
                </div>
                <div>
                  <label className="text-slate-400 text-xs mb-1 block">Product Name</label>
                  <input value={form.product_name} onChange={e => setForm(f => ({ ...f, product_name: e.target.value }))}
                    className="w-full bg-slate-800 border border-white/10 rounded-lg px-3 py-2 text-white text-sm focus:outline-none focus:border-violet-500" />
                </div>
                <div>
                  <label className="text-slate-400 text-xs mb-1 block">Batch Lot ID (UUID) *</label>
                  <input required value={form.batch_lot_id} onChange={e => setForm(f => ({ ...f, batch_lot_id: e.target.value }))}
                    placeholder="UUID of batch lot"
                    className="w-full bg-slate-800 border border-white/10 rounded-lg px-3 py-2 text-white text-sm focus:outline-none focus:border-violet-500" />
                </div>
                <div>
                  <label className="text-slate-400 text-xs mb-1 block">Check Date *</label>
                  <input required type="date" value={form.check_date} onChange={e => setForm(f => ({ ...f, check_date: e.target.value }))}
                    className="w-full bg-slate-800 border border-white/10 rounded-lg px-3 py-2 text-white text-sm focus:outline-none focus:border-violet-500" />
                </div>
                <div>
                  <label className="text-slate-400 text-xs mb-1 block">Checked By *</label>
                  <input required value={form.checked_by} onChange={e => setForm(f => ({ ...f, checked_by: e.target.value }))}
                    className="w-full bg-slate-800 border border-white/10 rounded-lg px-3 py-2 text-white text-sm focus:outline-none focus:border-violet-500" />
                </div>
                <div>
                  <label className="text-slate-400 text-xs mb-1 block">Result *</label>
                  <select required value={form.result} onChange={e => setForm(f => ({ ...f, result: e.target.value }))}
                    className="w-full bg-slate-800 border border-white/10 rounded-lg px-3 py-2 text-white text-sm focus:outline-none focus:border-violet-500">
                    <option value="pass">Pass</option>
                    <option value="fail">Fail</option>
                    <option value="conditional">Conditional</option>
                  </select>
                </div>
                <div className="col-span-2">
                  <label className="text-slate-400 text-xs mb-1 block">Parameters (JSON)</label>
                  <textarea value={form.parameters} onChange={e => setForm(f => ({ ...f, parameters: e.target.value }))}
                    rows={3} placeholder={'{\n  "pH": "6.8",\n  "dissolution": "85%",\n  "hardness": "120N"\n}'}
                    className="w-full bg-slate-800 border border-white/10 rounded-lg px-3 py-2 text-white text-sm font-mono focus:outline-none focus:border-violet-500" />
                </div>
                <div className="col-span-2">
                  <label className="text-slate-400 text-xs mb-1 block">Remarks</label>
                  <textarea value={form.remarks} onChange={e => setForm(f => ({ ...f, remarks: e.target.value }))}
                    rows={2} className="w-full bg-slate-800 border border-white/10 rounded-lg px-3 py-2 text-white text-sm focus:outline-none focus:border-violet-500" />
                </div>
                <div className="col-span-2">
                  <label className="text-slate-400 text-xs mb-1 block">Action Taken</label>
                  <textarea value={form.action_taken} onChange={e => setForm(f => ({ ...f, action_taken: e.target.value }))}
                    rows={2} className="w-full bg-slate-800 border border-white/10 rounded-lg px-3 py-2 text-white text-sm focus:outline-none focus:border-violet-500" />
                </div>
              </div>
              <div className="flex justify-end gap-3 pt-2">
                <button type="button" onClick={() => setShowAdd(false)} className="px-4 py-2 text-slate-400 hover:text-white text-sm">Cancel</button>
                <button type="submit" disabled={createMut.isPending}
                  className="px-5 py-2 bg-violet-600 hover:bg-violet-500 text-white text-sm rounded-lg transition-colors disabled:opacity-50">
                  {createMut.isPending ? 'Saving...' : 'Add QC Record'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

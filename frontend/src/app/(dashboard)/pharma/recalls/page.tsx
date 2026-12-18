'use client';

import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { ShieldAlert, X, ChevronRight } from 'lucide-react';

type Recall = {
  id: string;
  batch_lot_id: string;
  batch_number: string;
  product_name: string;
  recall_date: string;
  reason: string;
  quantity_recalled: number;
  quantity_returned: number;
  status: string;
  initiated_by: string;
  notes: string | null;
};

const STATUS_FLOW: Record<string, string> = {
  initiated: 'in_progress',
  in_progress: 'completed',
};

function statusBadge(status: string) {
  const map: Record<string, string> = {
    initiated: 'bg-orange-900/30 text-orange-300',
    in_progress: 'bg-blue-900/30 text-blue-300',
    completed: 'bg-green-900/30 text-green-300',
  };
  const labels: Record<string, string> = {
    initiated: 'Initiated',
    in_progress: 'In Progress',
    completed: 'Completed',
  };
  return (
    <span className={`px-2 py-0.5 rounded text-xs font-medium ${map[status] || 'bg-gray-100 text-slate-300'}`}>
      {labels[status] || status}
    </span>
  );
}

export default function RecallsPage() {
  const qc = useQueryClient();
  const [editRecall, setEditRecall] = useState<Recall | null>(null);
  const [updateForm, setUpdateForm] = useState({ status: '', quantity_returned: '', notes: '' });

  const { data, isLoading } = useQuery({
    queryKey: ['pharma-recalls'],
    queryFn: () => api.get('/pharma/recalls'),
  });

  const recalls: Recall[] = data?.data || [];

  const updateMut = useMutation({
    mutationFn: ({ id, d }: { id: string; d: object }) => api.put(`/pharma/recalls/${id}`, d),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['pharma-recalls'] }); setEditRecall(null); },
  });

  const openEdit = (r: Recall) => {
    setEditRecall(r);
    setUpdateForm({ status: r.status, quantity_returned: String(r.quantity_returned), notes: r.notes || '' });
  };

  const handleAdvance = (r: Recall) => {
    const nextStatus = STATUS_FLOW[r.status];
    if (!nextStatus) return;
    updateMut.mutate({ id: r.id, d: { status: nextStatus } });
  };

  const handleUpdate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editRecall) return;
    updateMut.mutate({ id: editRecall.id, d: updateForm });
  };

  const active = recalls.filter(r => r.status !== 'completed');
  const completed = recalls.filter(r => r.status === 'completed');

  return (
    <div className="p-6 space-y-5">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-[#101828] flex items-center gap-2">
            <ShieldAlert size={22} className="text-rose-400" /> Recall Management
          </h1>
          <p className="text-slate-400 text-sm mt-1">Track and resolve product recall workflows</p>
        </div>
      </div>

      {/* Alert Banner */}
      {active.length > 0 && (
        <div className="flex items-center gap-3 bg-rose-900/20 border border-rose-500/30 rounded-lg px-4 py-3 text-rose-300">
          <ShieldAlert size={16} />
          <span className="text-sm font-medium">{active.length} active recall{active.length > 1 ? 's' : ''} require attention</span>
        </div>
      )}

      {/* Stats */}
      <div className="flex gap-4">
        {[
          { label: 'Total Recalls', value: recalls.length, color: 'text-[#101828]' },
          { label: 'Active', value: active.length, color: 'text-rose-400' },
          { label: 'In Progress', value: recalls.filter(r => r.status === 'in_progress').length, color: 'text-blue-400' },
          { label: 'Completed', value: completed.length, color: 'text-green-400' },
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
              <th className="text-left px-4 py-3">Batch #</th>
              <th className="text-left px-4 py-3">Product</th>
              <th className="text-left px-4 py-3">Recall Date</th>
              <th className="text-left px-4 py-3">Reason</th>
              <th className="text-right px-4 py-3">Qty Recalled</th>
              <th className="text-right px-4 py-3">Qty Returned</th>
              <th className="text-left px-4 py-3">Status</th>
              <th className="text-left px-4 py-3">Actions</th>
            </tr>
          </thead>
          <tbody>
            {isLoading ? (
              <tr><td colSpan={8} className="text-center py-8 text-slate-500">Loading...</td></tr>
            ) : recalls.length === 0 ? (
              <tr><td colSpan={8} className="text-center py-8 text-slate-500">No recalls on record</td></tr>
            ) : (
              recalls.map(r => (
                <tr key={r.id} className="border-t border-gray-200 hover:bg-gray-50 transition-colors">
                  <td className="px-4 py-3 text-violet-300 font-mono text-xs">{r.batch_number}</td>
                  <td className="px-4 py-3 text-[#101828] font-medium">{r.product_name}</td>
                  <td className="px-4 py-3 text-slate-400 text-xs">{r.recall_date}</td>
                  <td className="px-4 py-3 text-slate-300 text-xs max-w-[200px] truncate">{r.reason}</td>
                  <td className="px-4 py-3 text-right text-[#101828]">{r.quantity_recalled.toLocaleString()}</td>
                  <td className="px-4 py-3 text-right text-green-400">{r.quantity_returned.toLocaleString()}</td>
                  <td className="px-4 py-3">{statusBadge(r.status)}</td>
                  <td className="px-4 py-3 flex items-center gap-2">
                    <button onClick={() => openEdit(r)}
                      className="text-xs px-2 py-1 bg-gray-100 hover:bg-slate-600 text-slate-300 rounded transition-colors">
                      Edit
                    </button>
                    {STATUS_FLOW[r.status] && (
                      <button onClick={() => handleAdvance(r)}
                        className="text-xs px-2 py-1 bg-blue-900/40 hover:bg-blue-800/50 text-blue-300 rounded transition-colors flex items-center gap-1">
                        <ChevronRight size={11} /> Advance
                      </button>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Edit Modal */}
      {editRecall && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4">
          <div className="bg-white border border-gray-200 rounded-2xl w-full max-w-md">
            <div className="flex items-center justify-between p-5 border-b border-gray-200">
              <h2 className="text-[#101828] font-semibold">Update Recall</h2>
              <button onClick={() => setEditRecall(null)} className="text-slate-400 hover:text-[#101828]"><X size={18} /></button>
            </div>
            <form onSubmit={handleUpdate} className="p-5 space-y-4">
              <div className="bg-white rounded-lg p-3 text-sm">
                <div className="text-[#101828] font-medium">{editRecall.product_name}</div>
                <div className="text-slate-400 text-xs">Batch: {editRecall.batch_number}</div>
              </div>
              <div>
                <label className="text-slate-400 text-xs mb-1 block">Status</label>
                <select value={updateForm.status} onChange={e => setUpdateForm(f => ({ ...f, status: e.target.value }))}
                  className="w-full bg-white border border-gray-200 rounded-lg px-3 py-2 text-[#101828] text-sm focus:outline-none focus:border-violet-500">
                  <option value="initiated">Initiated</option>
                  <option value="in_progress">In Progress</option>
                  <option value="completed">Completed</option>
                </select>
              </div>
              <div>
                <label className="text-slate-400 text-xs mb-1 block">Quantity Returned</label>
                <input type="number" value={updateForm.quantity_returned}
                  onChange={e => setUpdateForm(f => ({ ...f, quantity_returned: e.target.value }))}
                  className="w-full bg-white border border-gray-200 rounded-lg px-3 py-2 text-[#101828] text-sm focus:outline-none focus:border-violet-500" />
              </div>
              <div>
                <label className="text-slate-400 text-xs mb-1 block">Notes</label>
                <textarea value={updateForm.notes} onChange={e => setUpdateForm(f => ({ ...f, notes: e.target.value }))}
                  rows={3} className="w-full bg-white border border-gray-200 rounded-lg px-3 py-2 text-[#101828] text-sm focus:outline-none focus:border-violet-500" />
              </div>
              <div className="flex justify-end gap-3 pt-2">
                <button type="button" onClick={() => setEditRecall(null)} className="px-4 py-2 text-slate-400 hover:text-[#101828] text-sm">Cancel</button>
                <button type="submit" disabled={updateMut.isPending}
                  className="px-5 py-2 bg-violet-600 hover:bg-violet-500 text-white text-sm rounded-lg transition-colors disabled:opacity-50">
                  {updateMut.isPending ? 'Saving...' : 'Update Recall'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

'use client';

import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api, getErrorMessage } from '@/lib/api';
import { PageHeader } from '@/components/ui/PageHeader';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import toast from 'react-hot-toast';
import { Plus, X, ChevronDown, ChevronRight } from 'lucide-react';

interface Session {
  id: string;
  session_number: string;
  cashier_name: string | null;
  opened_at: string | null;
  closed_at: string | null;
  opening_cash: number;
  closing_cash: number | null;
  total_sales: number;
  total_transactions: number;
  total_expenses: number;
  net_cash: number;
  duration_minutes?: number;
  status: string;
}

interface SessionReport {
  cash_sales: number;
  card_sales: number;
  easypaisa_sales: number;
  jazzcash_sales: number;
  bank_sales: number;
  expenses: { category: string; amount: number }[];
  total_transactions: number;
}

function formatDuration(minutes?: number) {
  if (!minutes) return '—';
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return `${h}h ${m}m`;
}

export default function POSSessionsPage() {
  const qc = useQueryClient();
  const [openModal, setOpenModal] = useState(false);
  const [closeModal, setCloseModal] = useState(false);
  const [openingCash, setOpeningCash] = useState('');
  const [closingCash, setClosingCash] = useState('');
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [expandedReports, setExpandedReports] = useState<Record<string, SessionReport>>({});

  const { data: sessions = [], isLoading } = useQuery<Session[]>({
    queryKey: ['pos-sessions'],
    queryFn: () => api.get('/pos/sessions').then(r => r.data?.items || r.data),
  });

  const { data: currentSession } = useQuery<Session | null>({
    queryKey: ['pos-session-current'],
    queryFn: () => api.get('/pos/sessions/current').then(r => r.data).catch(() => null),
  });

  const openMut = useMutation({
    mutationFn: (cash: number) => api.post('/pos/sessions/open', { opening_cash: cash }).then(r => r.data),
    onSuccess: () => {
      toast.success('Session opened!');
      setOpenModal(false); setOpeningCash('');
      qc.invalidateQueries({ queryKey: ['pos-sessions'] });
      qc.invalidateQueries({ queryKey: ['pos-session-current'] });
    },
    onError: (e: any) => toast.error(getErrorMessage(e)),
  });

  const closeMut = useMutation({
    mutationFn: (cash: number) => api.post('/pos/sessions/close', { closing_cash: cash }).then(r => r.data),
    onSuccess: (data) => {
      toast.success(`Session closed. Total: PKR ${data.total_sales?.toLocaleString()}`);
      setCloseModal(false); setClosingCash('');
      qc.invalidateQueries({ queryKey: ['pos-sessions'] });
      qc.invalidateQueries({ queryKey: ['pos-session-current'] });
    },
    onError: (e: any) => toast.error(getErrorMessage(e)),
  });

  const toggleExpand = async (id: string) => {
    if (expandedId === id) { setExpandedId(null); return; }
    setExpandedId(id);
    if (!expandedReports[id]) {
      try {
        const data = await api.get(`/pos/reports/sessions/${id}`).then(r => r.data);
        setExpandedReports(prev => ({ ...prev, [id]: data }));
      } catch { /* ignore */ }
    }
  };

  const hasOpen = currentSession?.status === 'open';
  const totalRevenue = sessions.reduce((s, x) => s + (x.total_sales || 0), 0);
  const totalTx = sessions.reduce((s, x) => s + (x.total_transactions || 0), 0);
  const avgSale = totalTx > 0 ? totalRevenue / totalTx : 0;

  return (
    <div className="p-6 space-y-6">
      <PageHeader
        title="POS Sessions"
        subtitle="Manage cashier sessions and track daily totals"
        actions={
          <div className="flex gap-2">
            {hasOpen && <Button variant="danger" size="sm" onClick={() => setCloseModal(true)}>Close Session</Button>}
            <Button variant="primary" size="sm" onClick={() => setOpenModal(true)} icon={<Plus size={14} />}>Open New Session</Button>
          </div>
        }
      />

      {/* Summary cards */}
      <div className="grid grid-cols-4 gap-4">
        {[
          { label: 'Total Sessions', value: sessions.length.toString(), color: 'text-blue-600' },
          { label: 'Total Revenue', value: `PKR ${totalRevenue.toLocaleString()}`, color: 'text-green-600' },
          { label: 'Total Transactions', value: totalTx.toString(), color: 'text-violet-600' },
          { label: 'Avg Sale', value: `PKR ${Math.round(avgSale).toLocaleString()}`, color: 'text-orange-600' },
        ].map(card => (
          <div key={card.label} className="bg-white border border-gray-100 rounded-2xl p-4 shadow-sm">
            <div className="text-xs text-gray-500 mb-1">{card.label}</div>
            <div className={`text-xl font-bold ${card.color}`}>{card.value}</div>
          </div>
        ))}
      </div>

      {/* Active session banner */}
      {hasOpen && currentSession && (
        <div className="bg-green-50 border border-green-200 rounded-xl p-4 flex items-center gap-4">
          <div className="w-3 h-3 bg-green-500 rounded-full animate-pulse" />
          <div>
            <div className="font-semibold text-green-800">Active: {currentSession.session_number}</div>
            <div className="text-sm text-green-600">
              Opened {currentSession.opened_at ? new Date(currentSession.opened_at).toLocaleTimeString() : '—'} &bull; Opening cash: PKR {currentSession.opening_cash?.toLocaleString()}
            </div>
          </div>
          <div className="ml-auto">
            <a href="/pos" className="text-sm bg-green-600 hover:bg-green-700 text-white px-3 py-1.5 rounded-lg transition-colors">Go to POS →</a>
          </div>
        </div>
      )}

      {/* Sessions table */}
      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-gray-50 border-b border-gray-100">
            <tr>
              <th className="w-8 px-4 py-3"></th>
              <th className="text-left px-4 py-3 text-gray-500 font-medium text-xs uppercase tracking-wide">Session #</th>
              <th className="text-left px-4 py-3 text-gray-500 font-medium text-xs uppercase tracking-wide">Cashier</th>
              <th className="text-left px-4 py-3 text-gray-500 font-medium text-xs uppercase tracking-wide">Date</th>
              <th className="text-left px-4 py-3 text-gray-500 font-medium text-xs uppercase tracking-wide">Duration</th>
              <th className="text-right px-4 py-3 text-gray-500 font-medium text-xs uppercase tracking-wide">Opening Cash</th>
              <th className="text-right px-4 py-3 text-gray-500 font-medium text-xs uppercase tracking-wide">Total Sales</th>
              <th className="text-right px-4 py-3 text-gray-500 font-medium text-xs uppercase tracking-wide">Expenses</th>
              <th className="text-right px-4 py-3 text-gray-500 font-medium text-xs uppercase tracking-wide">Net</th>
              <th className="text-left px-4 py-3 text-gray-500 font-medium text-xs uppercase tracking-wide">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-50">
            {isLoading ? (
              <tr><td colSpan={10} className="text-center py-12 text-gray-400">Loading sessions...</td></tr>
            ) : sessions.length === 0 ? (
              <tr><td colSpan={10} className="text-center py-12 text-gray-400">No sessions yet. Open one to start selling.</td></tr>
            ) : sessions.flatMap(s => {
              const rows = [
                <tr key={s.id} onClick={() => toggleExpand(s.id)} className="hover:bg-gray-50 cursor-pointer transition-colors">
                  <td className="px-4 py-3">
                    {expandedId === s.id ? <ChevronDown size={14} className="text-gray-400" /> : <ChevronRight size={14} className="text-gray-400" />}
                  </td>
                  <td className="px-4 py-3 font-medium text-gray-900">{s.session_number}</td>
                  <td className="px-4 py-3 text-gray-600">{s.cashier_name || '—'}</td>
                  <td className="px-4 py-3 text-gray-500">{s.opened_at ? new Date(s.opened_at).toLocaleDateString() : '—'}</td>
                  <td className="px-4 py-3 text-gray-500">{formatDuration(s.duration_minutes)}</td>
                  <td className="px-4 py-3 text-right text-gray-600">PKR {(s.opening_cash || 0).toLocaleString()}</td>
                  <td className="px-4 py-3 text-right font-semibold text-gray-900">PKR {(s.total_sales || 0).toLocaleString()}</td>
                  <td className="px-4 py-3 text-right text-red-600">PKR {(s.total_expenses || 0).toLocaleString()}</td>
                  <td className="px-4 py-3 text-right font-semibold text-green-700">PKR {(s.net_cash || 0).toLocaleString()}</td>
                  <td className="px-4 py-3">
                    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium ${s.status === 'open' ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-600'}`}>
                      {s.status === 'open' && <span className="w-1.5 h-1.5 bg-green-500 rounded-full" />}
                      {s.status === 'open' ? 'Open' : 'Closed'}
                    </span>
                  </td>
                </tr>
              ];
              if (expandedId === s.id) {
                rows.push(
                  <tr key={`${s.id}-detail`} className="bg-gray-50/80">
                    <td colSpan={10} className="px-6 py-4">
                      {expandedReports[s.id] ? (
                        <div className="grid grid-cols-3 gap-6">
                          <div>
                            <h4 className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">Payment Breakdown</h4>
                            <div className="space-y-1">
                              {([['Cash', expandedReports[s.id].cash_sales], ['Card', expandedReports[s.id].card_sales], ['Easypaisa', expandedReports[s.id].easypaisa_sales], ['JazzCash', expandedReports[s.id].jazzcash_sales], ['Bank', expandedReports[s.id].bank_sales]] as [string, number][]).map(([method, amount]) => (
                                <div key={method} className="flex justify-between text-xs text-gray-600">
                                  <span>{method}</span>
                                  <span className="font-medium">PKR {(amount || 0).toLocaleString()}</span>
                                </div>
                              ))}
                            </div>
                          </div>
                          <div>
                            <h4 className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">Expenses</h4>
                            <div className="space-y-1">
                              {expandedReports[s.id].expenses?.length > 0 ? expandedReports[s.id].expenses.map((e, i) => (
                                <div key={i} className="flex justify-between text-xs text-gray-600">
                                  <span>{e.category}</span>
                                  <span className="text-red-600 font-medium">PKR {e.amount.toLocaleString()}</span>
                                </div>
                              )) : <div className="text-xs text-gray-400">No expenses</div>}
                            </div>
                          </div>
                          <div>
                            <h4 className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">Summary</h4>
                            <div className="text-xs text-gray-600 space-y-1">
                              <div className="flex justify-between"><span>Transactions</span><span className="font-medium">{s.total_transactions || 0}</span></div>
                            </div>
                            <a href={`/pos/reports?session=${s.id}`} className="mt-3 inline-block text-xs text-violet-600 hover:text-violet-700 font-medium">View Full Report →</a>
                          </div>
                        </div>
                      ) : (
                        <div className="text-xs text-gray-400">Loading report...</div>
                      )}
                    </td>
                  </tr>
                );
              }
              return rows;
            })}
          </tbody>
        </table>
      </div>

      {/* Open Session Modal */}
      <Modal open={openModal} onClose={() => setOpenModal(false)} title="Open New Session"
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setOpenModal(false)}>Cancel</Button>
            <Button variant="primary" loading={openMut.isPending} onClick={() => openMut.mutate(parseFloat(openingCash) || 0)}>Open Session</Button>
          </div>
        }
      >
        <label className="block text-sm font-medium text-gray-700 mb-1">Opening Cash (PKR)</label>
        <input type="number" min={0} value={openingCash} onChange={e => setOpeningCash(e.target.value)} placeholder="0" className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-violet-500" autoFocus />
      </Modal>

      {/* Close Session Modal */}
      <Modal open={closeModal} onClose={() => setCloseModal(false)} title="Close Current Session"
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setCloseModal(false)}>Cancel</Button>
            <Button variant="danger" loading={closeMut.isPending} onClick={() => closeMut.mutate(parseFloat(closingCash) || 0)}>Close Session</Button>
          </div>
        }
      >
        {currentSession && (
          <div className="bg-gray-50 rounded-lg p-3 mb-4 space-y-1 text-sm">
            <div className="flex justify-between text-gray-600"><span>Session</span><span className="font-medium">{currentSession.session_number}</span></div>
            <div className="flex justify-between text-gray-600"><span>Total Sales</span><span className="font-semibold text-green-700">PKR {(currentSession.total_sales || 0).toLocaleString()}</span></div>
          </div>
        )}
        <label className="block text-sm font-medium text-gray-700 mb-1">Closing Cash Count (PKR)</label>
        <input type="number" min={0} value={closingCash} onChange={e => setClosingCash(e.target.value)} placeholder="0" className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-violet-500" autoFocus />
      </Modal>
    </div>
  );
}

'use client';

import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api, getErrorMessage } from '@/lib/api';
import { PageHeader } from '@/components/ui/PageHeader';
import toast from 'react-hot-toast';
import { Plus, X, CheckCircle, Clock, DollarSign } from 'lucide-react';

interface Session {
  id: string;
  session_number: string;
  cashier_name: string | null;
  opened_at: string | null;
  closed_at: string | null;
  opening_cash: number;
  closing_cash: number | null;
  total_sales: number;
  status: string;
  notes: string | null;
}

export default function POSSessionsPage() {
  const qc = useQueryClient();
  const [openModal, setOpenModal] = useState(false);
  const [closeModal, setCloseModal] = useState(false);
  const [openingCash, setOpeningCash] = useState('');
  const [closingCash, setClosingCash] = useState('');

  const { data: sessions = [], isLoading } = useQuery<Session[]>({
    queryKey: ['pos-sessions'],
    queryFn: () => api.get('/pos/sessions').then(r => r.data),
  });

  const { data: currentSession } = useQuery<Session | null>({
    queryKey: ['pos-session'],
    queryFn: () => api.get('/pos/sessions/current').then(r => r.data),
  });

  const openMut = useMutation({
    mutationFn: (cash: number) =>
      api.post('/pos/sessions/open', { opening_cash: cash }).then(r => r.data),
    onSuccess: () => {
      toast.success('Session opened!');
      setOpenModal(false);
      setOpeningCash('');
      qc.invalidateQueries({ queryKey: ['pos-sessions'] });
      qc.invalidateQueries({ queryKey: ['pos-session'] });
    },
    onError: (e: any) => toast.error(getErrorMessage(e)),
  });

  const closeMut = useMutation({
    mutationFn: (cash: number) =>
      api.post('/pos/sessions/close', { closing_cash: cash }).then(r => r.data),
    onSuccess: (data) => {
      toast.success(`Session closed. Total sales: PKR ${data.total_sales?.toLocaleString()}`);
      setCloseModal(false);
      setClosingCash('');
      qc.invalidateQueries({ queryKey: ['pos-sessions'] });
      qc.invalidateQueries({ queryKey: ['pos-session'] });
    },
    onError: (e: any) => toast.error(getErrorMessage(e)),
  });

  const hasOpen = currentSession?.status === 'open';

  return (
    <div className="p-6 space-y-6">
      <PageHeader
        title="POS Sessions"
        subtitle="Manage cashier sessions and track daily totals"
        actions={
          <div className="flex gap-2">
            {hasOpen ? (
              <button
                onClick={() => setCloseModal(true)}
                className="flex items-center gap-2 bg-red-600 hover:bg-red-700 text-white px-4 py-2 rounded-lg text-sm font-medium transition-colors"
              >
                <X size={16} />
                Close Session
              </button>
            ) : (
              <button
                onClick={() => setOpenModal(true)}
                className="flex items-center gap-2 bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg text-sm font-medium transition-colors"
              >
                <Plus size={16} />
                Open Session
              </button>
            )}
          </div>
        }
      />

      {/* Current session banner */}
      {hasOpen && currentSession && (
        <div className="bg-green-50 border border-green-200 rounded-xl p-4 flex items-center gap-4">
          <div className="w-3 h-3 bg-green-500 rounded-full animate-pulse" />
          <div>
            <div className="font-semibold text-green-800">Session Active: {currentSession.session_number}</div>
            <div className="text-sm text-green-600">
              Opened at {currentSession.opened_at ? new Date(currentSession.opened_at).toLocaleTimeString() : '—'} &bull;
              Opening cash: PKR {currentSession.opening_cash?.toLocaleString()}
            </div>
          </div>
          <div className="ml-auto">
            <a href="/pos" className="text-sm bg-green-600 hover:bg-green-700 text-white px-3 py-1.5 rounded-lg">
              Go to POS
            </a>
          </div>
        </div>
      )}

      {/* Sessions table */}
      <div className="bg-white rounded-xl border shadow-sm overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-gray-50 border-b">
            <tr>
              <th className="text-left px-4 py-3 text-gray-600 font-medium">Session #</th>
              <th className="text-left px-4 py-3 text-gray-600 font-medium">Cashier</th>
              <th className="text-left px-4 py-3 text-gray-600 font-medium">Opened</th>
              <th className="text-left px-4 py-3 text-gray-600 font-medium">Closed</th>
              <th className="text-right px-4 py-3 text-gray-600 font-medium">Opening Cash</th>
              <th className="text-right px-4 py-3 text-gray-600 font-medium">Closing Cash</th>
              <th className="text-right px-4 py-3 text-gray-600 font-medium">Total Sales</th>
              <th className="text-center px-4 py-3 text-gray-600 font-medium">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {isLoading ? (
              <tr>
                <td colSpan={8} className="text-center py-12 text-gray-400">Loading sessions...</td>
              </tr>
            ) : sessions.length === 0 ? (
              <tr>
                <td colSpan={8} className="text-center py-12 text-gray-400">No sessions yet. Open one to start selling.</td>
              </tr>
            ) : (
              sessions.map(s => (
                <tr key={s.id} className="hover:bg-gray-50 transition-colors">
                  <td className="px-4 py-3 font-mono font-medium text-gray-900">{s.session_number}</td>
                  <td className="px-4 py-3 text-gray-700">{s.cashier_name || '—'}</td>
                  <td className="px-4 py-3 text-gray-600">
                    {s.opened_at ? new Date(s.opened_at).toLocaleString() : '—'}
                  </td>
                  <td className="px-4 py-3 text-gray-600">
                    {s.closed_at ? new Date(s.closed_at).toLocaleString() : '—'}
                  </td>
                  <td className="px-4 py-3 text-right text-gray-700">PKR {s.opening_cash?.toLocaleString()}</td>
                  <td className="px-4 py-3 text-right text-gray-700">
                    {s.closing_cash != null ? `PKR ${s.closing_cash?.toLocaleString()}` : '—'}
                  </td>
                  <td className="px-4 py-3 text-right font-semibold text-gray-900">
                    PKR {s.total_sales?.toLocaleString()}
                  </td>
                  <td className="px-4 py-3 text-center">
                    {s.status === 'open' ? (
                      <span className="inline-flex items-center gap-1 bg-green-100 text-green-700 px-2 py-0.5 rounded-full text-xs font-medium">
                        <span className="w-1.5 h-1.5 bg-green-500 rounded-full" />
                        Open
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 bg-gray-100 text-gray-600 px-2 py-0.5 rounded-full text-xs font-medium">
                        Closed
                      </span>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Open Session Modal */}
      {openModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-white rounded-2xl p-6 w-80 shadow-2xl">
            <div className="flex justify-between items-center mb-4">
              <h3 className="text-lg font-semibold text-gray-900">Open POS Session</h3>
              <button onClick={() => setOpenModal(false)} className="text-gray-400 hover:text-gray-600">
                <X size={18} />
              </button>
            </div>
            <label className="text-sm text-gray-600 block mb-1">Opening Cash (PKR)</label>
            <input
              type="number"
              min={0}
              value={openingCash}
              onChange={e => setOpeningCash(e.target.value)}
              placeholder="0"
              className="w-full border border-gray-300 rounded-lg px-3 py-2 text-gray-900 mb-4 focus:outline-none focus:ring-2 focus:ring-blue-500"
              autoFocus
            />
            <div className="flex gap-2">
              <button
                onClick={() => setOpenModal(false)}
                className="flex-1 border border-gray-300 text-gray-700 py-2.5 rounded-xl text-sm font-medium hover:bg-gray-50 transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={() => openMut.mutate(parseFloat(openingCash) || 0)}
                disabled={openMut.isPending}
                className="flex-1 bg-blue-600 hover:bg-blue-700 disabled:opacity-40 text-white font-semibold py-2.5 rounded-xl text-sm transition-colors"
              >
                {openMut.isPending ? 'Opening...' : 'Open'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Close Session Modal */}
      {closeModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-white rounded-2xl p-6 w-80 shadow-2xl">
            <div className="flex justify-between items-center mb-4">
              <h3 className="text-lg font-semibold text-gray-900">Close Session</h3>
              <button onClick={() => setCloseModal(false)} className="text-gray-400 hover:text-gray-600">
                <X size={18} />
              </button>
            </div>
            {currentSession && (
              <div className="bg-gray-50 rounded-lg p-3 mb-4 space-y-1 text-sm">
                <div className="flex justify-between text-gray-600">
                  <span>Session</span>
                  <span className="font-medium text-gray-900">{currentSession.session_number}</span>
                </div>
                <div className="flex justify-between text-gray-600">
                  <span>Opening Cash</span>
                  <span className="font-medium text-gray-900">PKR {currentSession.opening_cash?.toLocaleString()}</span>
                </div>
              </div>
            )}
            <label className="text-sm text-gray-600 block mb-1">Closing Cash Count (PKR)</label>
            <input
              type="number"
              min={0}
              value={closingCash}
              onChange={e => setClosingCash(e.target.value)}
              placeholder="0"
              className="w-full border border-gray-300 rounded-lg px-3 py-2 text-gray-900 mb-4 focus:outline-none focus:ring-2 focus:ring-blue-500"
              autoFocus
            />
            <div className="flex gap-2">
              <button
                onClick={() => setCloseModal(false)}
                className="flex-1 border border-gray-300 text-gray-700 py-2.5 rounded-xl text-sm font-medium hover:bg-gray-50 transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={() => closeMut.mutate(parseFloat(closingCash) || 0)}
                disabled={closeMut.isPending}
                className="flex-1 bg-red-600 hover:bg-red-700 disabled:opacity-40 text-white font-semibold py-2.5 rounded-xl text-sm transition-colors"
              >
                {closeMut.isPending ? 'Closing...' : 'Close Session'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

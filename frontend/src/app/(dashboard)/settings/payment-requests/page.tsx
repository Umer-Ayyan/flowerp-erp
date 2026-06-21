'use client';

import { useEffect, useState, useCallback } from 'react';
import { CheckCircle, XCircle, Clock, RefreshCw } from 'lucide-react';
import { api } from '@/lib/api';
import { useAuthStore } from '@/store/auth.store';
import { PageHeader } from '@/components/ui/PageHeader';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';

interface PaymentRequestRow {
  id: string;
  organization_id: string;
  org_name: string;
  org_email: string;
  plan: string;
  amount: number;
  payment_method: string;
  transaction_id: string;
  notes?: string;
  status: 'pending' | 'approved' | 'rejected';
  reviewed_by?: string;
  reviewed_at?: string;
  rejection_reason?: string;
  created_at: string;
}

function StatusBadge({ status }: { status: string }) {
  const map: Record<string, { label: string; cls: string; icon: React.ReactNode }> = {
    pending: { label: 'Pending', cls: 'bg-yellow-50 text-yellow-700 border-yellow-200', icon: <Clock className="h-3 w-3" /> },
    approved: { label: 'Approved', cls: 'bg-green-50 text-green-700 border-green-200', icon: <CheckCircle className="h-3 w-3" /> },
    rejected: { label: 'Rejected', cls: 'bg-red-50 text-red-700 border-red-200', icon: <XCircle className="h-3 w-3" /> },
  };
  const cfg = map[status] ?? { label: status, cls: 'bg-gray-50 text-gray-700 border-gray-200', icon: null };
  return (
    <span className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs font-medium ${cfg.cls}`}>
      {cfg.icon}{cfg.label}
    </span>
  );
}

type FilterStatus = 'all' | 'pending' | 'approved' | 'rejected';

export default function PaymentRequestsPage() {
  const { user } = useAuthStore();
  const [items, setItems] = useState<PaymentRequestRow[]>([]);
  const [pendingCount, setPendingCount] = useState(0);
  const [filter, setFilter] = useState<FilterStatus>('pending');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Approve modal
  const [approveTarget, setApproveTarget] = useState<PaymentRequestRow | null>(null);
  const [approving, setApproving] = useState(false);

  // Reject modal
  const [rejectTarget, setRejectTarget] = useState<PaymentRequestRow | null>(null);
  const [rejectReason, setRejectReason] = useState('');
  const [rejecting, setRejecting] = useState(false);
  const [actionError, setActionError] = useState('');

  const fetchRequests = useCallback(async (showRefreshing = false) => {
    if (showRefreshing) setRefreshing(true);
    else setLoading(true);
    try {
      const params = filter !== 'all' ? `?status=${filter}` : '';
      const res = await api.get(`/auth/admin/payment-requests${params}`);
      setItems(res.data.items ?? []);
      setPendingCount(res.data.pending_count ?? 0);
    } catch {
      // ignore
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [filter]);

  useEffect(() => { fetchRequests(); }, [fetchRequests]);

  // Guard — only superadmin should see this page
  if (user && !user.is_superuser) {
    return (
      <div className="p-6">
        <p className="text-sm text-gray-500">Access denied. Superadmin only.</p>
      </div>
    );
  }

  const handleApprove = async () => {
    if (!approveTarget) return;
    setApproving(true);
    setActionError('');
    try {
      await api.post(`/auth/admin/payment-requests/${approveTarget.id}/approve`); // eslint-disable-line @typescript-eslint/no-unused-vars
      setApproveTarget(null);
      fetchRequests(true);
    } catch (e: unknown) {
      setActionError((e as { response?: { data?: { detail?: string } } })?.response?.data?.detail ?? 'Failed to approve');
    } finally {
      setApproving(false);
    }
  };

  const handleReject = async () => {
    if (!rejectTarget || !rejectReason.trim()) {
      setActionError('Rejection reason is required');
      return;
    }
    setRejecting(true);
    setActionError('');
    try {
      await api.post(`/auth/admin/payment-requests/${rejectTarget.id}/reject`, { reason: rejectReason }); // eslint-disable-line @typescript-eslint/no-unused-vars
      setRejectTarget(null);
      setRejectReason('');
      fetchRequests(true);
    } catch (e: unknown) {
      setActionError((e as { response?: { data?: { detail?: string } } })?.response?.data?.detail ?? 'Failed to reject');
    } finally {
      setRejecting(false);
    }
  };

  const FILTERS: { key: FilterStatus; label: string }[] = [
    { key: 'pending', label: `Pending${pendingCount ? ` (${pendingCount})` : ''}` },
    { key: 'approved', label: 'Approved' },
    { key: 'rejected', label: 'Rejected' },
    { key: 'all', label: 'All' },
  ];

  return (
    <div className="p-6">
      <PageHeader
        title="Payment Requests"
        subtitle="Review and approve manual payment submissions"
        actions={
          <Button
            variant="secondary"
            size="sm"
            icon={<RefreshCw className={`h-4 w-4 ${refreshing ? 'animate-spin' : ''}`} />}
            onClick={() => fetchRequests(true)}
          >
            Refresh
          </Button>
        }
      />

      {/* Filter tabs */}
      <div className="flex gap-1 mb-5 bg-gray-100 rounded-lg p-1 w-fit">
        {FILTERS.map((f) => (
          <button
            key={f.key}
            onClick={() => setFilter(f.key)}
            className={`px-3 py-1.5 rounded-md text-sm font-medium transition-all ${
              filter === f.key
                ? 'bg-white text-gray-900 shadow-sm'
                : 'text-gray-500 hover:text-gray-700'
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-20 text-gray-400 text-sm">Loading…</div>
      ) : items.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 text-gray-400">
          <p className="text-sm">No payment requests found.</p>
        </div>
      ) : (
        <div className="rounded-xl border border-gray-200 overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 border-b border-gray-200">
              <tr>
                <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wider">Organization</th>
                <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wider">Plan</th>
                <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wider">Amount</th>
                <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wider">Method</th>
                <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wider">Transaction ID</th>
                <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wider">Submitted</th>
                <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wider">Status</th>
                <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wider">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {items.map((row) => (
                <tr key={row.id} className="hover:bg-gray-50">
                  <td className="px-4 py-3">
                    <p className="font-medium text-gray-900">{row.org_name}</p>
                    <p className="text-xs text-gray-400">{row.org_email}</p>
                  </td>
                  <td className="px-4 py-3 capitalize font-medium text-gray-800">{row.plan}</td>
                  <td className="px-4 py-3 text-gray-700">PKR {row.amount.toLocaleString()}</td>
                  <td className="px-4 py-3 text-gray-600 capitalize">{row.payment_method.replace('_', ' ')}</td>
                  <td className="px-4 py-3 font-mono text-xs text-gray-600">{row.transaction_id}</td>
                  <td className="px-4 py-3 text-xs text-gray-500">
                    {new Date(row.created_at).toLocaleDateString('en-PK', { day: '2-digit', month: 'short', year: 'numeric' })}
                  </td>
                  <td className="px-4 py-3">
                    <StatusBadge status={row.status} />
                    {row.rejection_reason && (
                      <p className="text-xs text-red-500 mt-1 max-w-[150px] truncate" title={row.rejection_reason}>
                        {row.rejection_reason}
                      </p>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    {row.status === 'pending' && (
                      <div className="flex gap-2">
                        <button
                          onClick={() => { setApproveTarget(row); setActionError(''); }}
                          className="inline-flex items-center gap-1 rounded-lg bg-green-600 hover:bg-green-700 text-white text-xs font-medium px-2.5 py-1.5 transition-colors"
                        >
                          <CheckCircle className="h-3 w-3" /> Approve
                        </button>
                        <button
                          onClick={() => { setRejectTarget(row); setRejectReason(''); setActionError(''); }}
                          className="inline-flex items-center gap-1 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-medium px-2.5 py-1.5 transition-colors"
                        >
                          <XCircle className="h-3 w-3" /> Reject
                        </button>
                      </div>
                    )}
                    {row.status !== 'pending' && (
                      <span className="text-xs text-gray-400">—</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Approve confirm modal */}
      <Modal
        open={!!approveTarget}
        onClose={() => setApproveTarget(null)}
        title="Approve Payment"
        subtitle={approveTarget ? `${approveTarget.org_name} — ${approveTarget.plan} plan` : ''}
        size="sm"
      >
        {approveTarget && (
          <div className="space-y-4">
            <div className="rounded-lg bg-gray-50 border border-gray-200 p-3 text-sm space-y-1">
              <div className="flex justify-between"><span className="text-gray-500">Plan</span><span className="font-medium capitalize">{approveTarget.plan}</span></div>
              <div className="flex justify-between"><span className="text-gray-500">Amount</span><span className="font-medium">PKR {approveTarget.amount.toLocaleString()}</span></div>
              <div className="flex justify-between"><span className="text-gray-500">Method</span><span className="font-medium capitalize">{approveTarget.payment_method.replace('_', ' ')}</span></div>
              <div className="flex justify-between"><span className="text-gray-500">TX ID</span><span className="font-mono text-xs">{approveTarget.transaction_id}</span></div>
              {approveTarget.notes && <div className="pt-1 text-gray-500 text-xs">{approveTarget.notes}</div>}
            </div>
            <p className="text-sm text-gray-600">
              This will upgrade <strong>{approveTarget.org_name}</strong> to the <strong className="capitalize">{approveTarget.plan}</strong> plan and set subscription active for 30 days.
            </p>
            {actionError && <p className="text-sm text-red-600 bg-red-50 border border-red-200 rounded-lg px-3 py-2">{actionError}</p>}
            <div className="flex gap-2">
              <Button variant="secondary" className="flex-1" onClick={() => setApproveTarget(null)}>Cancel</Button>
              <Button variant="primary" className="flex-1" loading={approving} onClick={handleApprove}>
                Confirm Approve
              </Button>
            </div>
          </div>
        )}
      </Modal>

      {/* Reject modal */}
      <Modal
        open={!!rejectTarget}
        onClose={() => setRejectTarget(null)}
        title="Reject Payment"
        subtitle={rejectTarget ? `${rejectTarget.org_name} — ${rejectTarget.plan} plan` : ''}
        size="sm"
      >
        {rejectTarget && (
          <div className="space-y-4">
            <p className="text-sm text-gray-600">
              Provide a reason for rejecting this payment request. The organization will see this message.
            </p>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Rejection Reason *</label>
              <textarea
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
                rows={3}
                placeholder="e.g. Transaction ID not found in Easypaisa records…"
                className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-red-500 resize-none"
              />
            </div>
            {actionError && <p className="text-sm text-red-600 bg-red-50 border border-red-200 rounded-lg px-3 py-2">{actionError}</p>}
            <div className="flex gap-2">
              <Button variant="secondary" className="flex-1" onClick={() => setRejectTarget(null)}>Cancel</Button>
              <Button variant="danger" className="flex-1" loading={rejecting} onClick={handleReject}>
                Reject Request
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}

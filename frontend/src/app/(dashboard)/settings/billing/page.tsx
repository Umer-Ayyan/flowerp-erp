'use client';

import { useEffect, useState, useCallback } from 'react';
import { CreditCard, CheckCircle, Clock, XCircle, Copy, Check, Zap } from 'lucide-react';
import { api } from '@/lib/api';
import { useAuthStore } from '@/store/auth.store';
import { PageHeader } from '@/components/ui/PageHeader';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';

// ── Types ─────────────────────────────────────────────────────────────────────

interface PaymentRequestItem {
  id: string;
  plan: string;
  amount: number;
  payment_method: string;
  transaction_id: string;
  notes?: string;
  status: 'pending' | 'approved' | 'rejected';
  rejection_reason?: string;
  reviewed_at?: string;
  created_at: string;
}

interface BillingStatus {
  plan: string;
  status: string;
  max_users: number;
  max_warehouses: number;
  trial_ends_at?: string;
  trial_days_left?: number;
  is_trial_expired?: boolean;
  subscription_ends_at?: string;
  subscription_days_left?: number;
  payment_requests: PaymentRequestItem[];
}

// ── Plan definitions ──────────────────────────────────────────────────────────

const PLANS = [
  {
    key: 'starter',
    label: 'Starter',
    price: 4999,
    users: '10 users',
    warehouses: '5 warehouses',
    features: ['All core modules', '10 team members', '5 warehouses', 'Email support'],
    highlight: false,
  },
  {
    key: 'business',
    label: 'Business',
    price: 12999,
    users: '25 users',
    warehouses: 'Unlimited warehouses',
    features: ['All modules incl. Manufacturing & CRM', '25 team members', 'Unlimited warehouses', 'Priority support', 'Advanced reports'],
    highlight: true,
  },
  {
    key: 'enterprise',
    label: 'Enterprise',
    price: 24999,
    users: 'Unlimited users',
    warehouses: 'Unlimited warehouses',
    features: ['Everything in Business', 'Unlimited team members', 'Dedicated onboarding', 'Custom integrations', 'SLA support'],
    highlight: false,
  },
];

// ── Payment methods ───────────────────────────────────────────────────────────

const PAYMENT_METHODS = {
  easypaisa: {
    label: 'Easypaisa',
    icon: '📱',
    fields: [
      { label: 'Account Number', value: '03021234790' },
      { label: 'Account Name', value: 'Muhammad Umer' },
    ],
  },
  bank_transfer: {
    label: 'UBL Bank Transfer',
    icon: '🏦',
    fields: [
      { label: 'Account Number', value: '1636333947229' },
      { label: 'Account Title', value: 'Muhammad Umer' },
      { label: 'Bank & Branch', value: 'UBL' },
    ],
  },
};

// ── CopyField helper ──────────────────────────────────────────────────────────

function CopyField({ label, value }: { label: string; value: string }) {
  const [copied, setCopied] = useState(false);
  const copy = () => {
    navigator.clipboard.writeText(value).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    });
  };
  return (
    <div className="flex items-center justify-between rounded-lg border border-gray-200 bg-gray-50 px-3 py-2">
      <div>
        <p className="text-xs text-gray-500">{label}</p>
        <p className="text-sm font-semibold text-gray-900">{value}</p>
      </div>
      <button onClick={copy} className="ml-3 text-gray-400 hover:text-blue-600 transition-colors">
        {copied ? <Check className="h-4 w-4 text-green-500" /> : <Copy className="h-4 w-4" />}
      </button>
    </div>
  );
}

// ── Status badge ──────────────────────────────────────────────────────────────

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

// ── Main page ─────────────────────────────────────────────────────────────────

export default function BillingPage() {
  const { user } = useAuthStore();
  const [billing, setBilling] = useState<BillingStatus | null>(null);
  const [loading, setLoading] = useState(true);

  // Modal state
  const [selectedPlan, setSelectedPlan] = useState<typeof PLANS[0] | null>(null);
  const [step, setStep] = useState<'method' | 'form' | 'success'>('method');
  const [method, setMethod] = useState<'easypaisa' | 'bank_transfer'>('easypaisa');
  const [txId, setTxId] = useState('');
  const [txAmount, setTxAmount] = useState('');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');

  const fetchBilling = useCallback(async () => {
    try {
      const res = await api.get('/auth/billing/status');
      setBilling(res.data);
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchBilling(); }, [fetchBilling]);

  const openPlanModal = (plan: typeof PLANS[0]) => {
    setSelectedPlan(plan);
    setStep('method');
    setMethod('easypaisa');
    setTxId('');
    setTxAmount(String(plan.price));
    setNotes('');
    setSubmitError('');
  };

  const closeModal = () => { setSelectedPlan(null); setStep('method'); };

  const handleSubmit = async () => {
    if (!txId.trim()) { setSubmitError('Transaction ID is required'); return; }
    if (!selectedPlan) return;
    setSubmitting(true);
    setSubmitError('');
    try {
      await api.post('/auth/billing/payment-request', {  // eslint-disable-line @typescript-eslint/no-unused-vars
        plan: selectedPlan.key,
        amount: parseFloat(txAmount) || selectedPlan.price,
        payment_method: method,
        transaction_id: txId.trim(),
        notes: notes || undefined,
      });
      setStep('success');
      fetchBilling();
    } catch (e: unknown) {
      const msg = (e as { response?: { data?: { detail?: string } } })?.response?.data?.detail ?? 'Failed to submit. Please try again.';
      setSubmitError(msg);
    } finally {
      setSubmitting(false);
    }
  };

  const currentPlanKey = billing?.plan ?? 'trial';
  const isTrial = currentPlanKey === 'trial';
  const trialDays = billing?.trial_days_left ?? 0;
  const subDays = billing?.subscription_days_left;

  return (
    <div className="p-6 max-w-5xl mx-auto">
      <PageHeader
        title="Billing & Plans"
        subtitle="Manage your FlowERP subscription"
      />

      {/* ── Current Plan Banner ── */}
      {billing && (
        <div className={`mb-8 rounded-xl border p-5 ${
          isTrial
            ? 'bg-amber-50 border-amber-200'
            : 'bg-blue-50 border-blue-200'
        }`}>
          <div className="flex flex-wrap items-center gap-4 justify-between">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-gray-500 mb-1">Current Plan</p>
              <p className="text-2xl font-bold text-gray-900 capitalize">{currentPlanKey}</p>
              <p className="text-sm text-gray-600 mt-1">
                {isTrial
                  ? billing.is_trial_expired
                    ? 'Trial has expired — upgrade to continue using FlowERP'
                    : `Trial expires in ${trialDays} day${trialDays !== 1 ? 's' : ''}`
                  : subDays !== undefined && subDays !== null
                    ? `Subscription renews in ${subDays} day${subDays !== 1 ? 's' : ''}`
                    : `Status: ${billing.status}`}
              </p>
            </div>
            <div className="flex gap-4 text-sm">
              <div className="text-center">
                <p className="font-bold text-lg text-gray-900">{billing.max_users === 9999 ? '∞' : billing.max_users}</p>
                <p className="text-gray-500 text-xs">Max Users</p>
              </div>
              <div className="text-center">
                <p className="font-bold text-lg text-gray-900">{billing.max_warehouses === 999 ? '∞' : billing.max_warehouses}</p>
                <p className="text-gray-500 text-xs">Warehouses</p>
              </div>
            </div>
            {isTrial && (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-100 border border-amber-300 px-3 py-1 text-xs font-semibold text-amber-800">
                <Clock className="h-3 w-3" />
                {billing.is_trial_expired ? 'Trial Expired' : `Trial — ${trialDays}d left`}
              </span>
            )}
          </div>
        </div>
      )}

      {/* ── Plans Grid ── */}
      <h2 className="text-base font-semibold text-gray-900 mb-4">Choose a Plan</h2>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-10">
        {PLANS.map((plan) => {
          const isCurrent = currentPlanKey === plan.key || (plan.key === 'business' && currentPlanKey === 'growth');
          return (
            <div
              key={plan.key}
              className={`relative rounded-xl border p-5 flex flex-col ${
                plan.highlight
                  ? 'border-blue-500 shadow-lg shadow-blue-100 bg-white ring-1 ring-blue-500'
                  : 'border-gray-200 bg-white shadow-sm'
              }`}
            >
              {plan.highlight && (
                <span className="absolute -top-3 left-1/2 -translate-x-1/2 inline-flex items-center gap-1 rounded-full bg-blue-600 px-3 py-0.5 text-xs font-semibold text-white">
                  <Zap className="h-3 w-3" /> Most Popular
                </span>
              )}
              <div className="mb-4">
                <p className="font-bold text-gray-900 text-lg">{plan.label}</p>
                <p className="text-2xl font-extrabold text-gray-900 mt-1">
                  PKR {plan.price.toLocaleString()}
                  <span className="text-sm font-normal text-gray-500">/mo</span>
                </p>
                <p className="text-xs text-gray-500 mt-1">{plan.users} · {plan.warehouses}</p>
              </div>
              <ul className="space-y-2 flex-1 mb-5">
                {plan.features.map((f) => (
                  <li key={f} className="flex items-start gap-2 text-sm text-gray-700">
                    <CheckCircle className="h-4 w-4 text-green-500 mt-0.5 shrink-0" />
                    {f}
                  </li>
                ))}
              </ul>
              <Button
                variant={isCurrent ? 'secondary' : plan.highlight ? 'primary' : 'secondary'}
                disabled={isCurrent}
                onClick={() => openPlanModal(plan)}
                className="w-full"
              >
                {isCurrent ? 'Current Plan' : `Upgrade to ${plan.label}`}
              </Button>
            </div>
          );
        })}
      </div>

      {/* ── Payment History ── */}
      {billing && billing.payment_requests.length > 0 && (
        <div>
          <h2 className="text-base font-semibold text-gray-900 mb-3">Payment History</h2>
          <div className="rounded-xl border border-gray-200 overflow-hidden">
            <table className="w-full text-sm">
              <thead className="bg-gray-50 border-b border-gray-200">
                <tr>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wider">Plan</th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wider">Amount</th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wider">Method</th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wider">Transaction ID</th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wider">Date</th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wider">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {billing.payment_requests.map((pr) => (
                  <tr key={pr.id} className="hover:bg-gray-50">
                    <td className="px-4 py-3 capitalize font-medium text-gray-900">{pr.plan}</td>
                    <td className="px-4 py-3 text-gray-700">PKR {pr.amount.toLocaleString()}</td>
                    <td className="px-4 py-3 text-gray-700 capitalize">{pr.payment_method.replace('_', ' ')}</td>
                    <td className="px-4 py-3 font-mono text-gray-600 text-xs">{pr.transaction_id}</td>
                    <td className="px-4 py-3 text-gray-500 text-xs">{new Date(pr.created_at).toLocaleDateString('en-PK', { day: '2-digit', month: 'short', year: 'numeric' })}</td>
                    <td className="px-4 py-3">
                      <StatusBadge status={pr.status} />
                      {pr.rejection_reason && (
                        <p className="text-xs text-red-500 mt-1">{pr.rejection_reason}</p>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {loading && (
        <div className="flex items-center justify-center py-20 text-gray-400 text-sm">Loading billing info…</div>
      )}

      {/* ── Payment Modal ── */}
      <Modal
        open={!!selectedPlan}
        onClose={closeModal}
        title={step === 'success' ? 'Payment Submitted!' : `Upgrade to ${selectedPlan?.label}`}
        subtitle={step === 'method' ? 'Choose how you want to pay' : step === 'form' ? 'Enter your payment details' : undefined}
        size="md"
      >
        {selectedPlan && step === 'method' && (
          <div className="space-y-4">
            <p className="text-sm text-gray-600">
              Amount: <span className="font-bold text-gray-900">PKR {selectedPlan.price.toLocaleString()}/month</span>
            </p>
            <div className="grid grid-cols-2 gap-3">
              {(['easypaisa', 'bank_transfer'] as const).map((m) => {
                const pm = PAYMENT_METHODS[m];
                return (
                  <button
                    key={m}
                    onClick={() => setMethod(m)}
                    className={`rounded-xl border-2 p-4 text-left transition-all ${
                      method === m ? 'border-blue-500 bg-blue-50' : 'border-gray-200 hover:border-gray-300'
                    }`}
                  >
                    <span className="text-2xl">{pm.icon}</span>
                    <p className="font-semibold text-sm text-gray-900 mt-1">{pm.label}</p>
                  </button>
                );
              })}
            </div>
            <div className="space-y-2 pt-2">
              <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Send payment to:</p>
              {PAYMENT_METHODS[method].fields.map((f) => (
                <CopyField key={f.label} label={f.label} value={f.value} />
              ))}
            </div>
            <Button variant="primary" className="w-full" onClick={() => setStep('form')}>
              I have sent the payment →
            </Button>
          </div>
        )}

        {selectedPlan && step === 'form' && (
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Transaction / Reference ID *</label>
              <input
                type="text"
                value={txId}
                onChange={(e) => setTxId(e.target.value)}
                placeholder="e.g. EP-1234567890"
                className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Amount Paid (PKR)</label>
              <input
                type="number"
                value={txAmount}
                onChange={(e) => setTxAmount(e.target.value)}
                className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Notes (optional)</label>
              <textarea
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                rows={3}
                placeholder="Any additional info for the admin…"
                className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none"
              />
            </div>
            {submitError && (
              <p className="text-sm text-red-600 bg-red-50 border border-red-200 rounded-lg px-3 py-2">{submitError}</p>
            )}
            <div className="flex gap-2 pt-1">
              <Button variant="secondary" onClick={() => setStep('method')} className="flex-1">Back</Button>
              <Button variant="primary" loading={submitting} onClick={handleSubmit} className="flex-1">
                Submit Payment Proof
              </Button>
            </div>
          </div>
        )}

        {step === 'success' && (
          <div className="text-center py-6">
            <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-green-100">
              <CheckCircle className="h-8 w-8 text-green-500" />
            </div>
            <p className="text-base font-semibold text-gray-900">Payment Submitted!</p>
            <p className="text-sm text-gray-500 mt-2">
              We will verify and activate your plan within 15 minutes.<br />
              You will be notified on WhatsApp.
            </p>
            <Button variant="primary" className="mt-6" onClick={closeModal}>Done</Button>
          </div>
        )}
      </Modal>
    </div>
  );
}

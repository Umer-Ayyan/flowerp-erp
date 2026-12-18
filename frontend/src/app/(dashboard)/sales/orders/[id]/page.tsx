'use client';

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useParams, useRouter } from 'next/navigation';
import { api, getErrorMessage } from '@/lib/api';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { formatCurrency, formatDate } from '@/lib/utils';
import { motion } from 'framer-motion';
import {
  ArrowLeft, CheckCircle, Truck, FileText, XCircle,
  Building2, Calendar, User, Package
} from 'lucide-react';
import toast from 'react-hot-toast';

// Enterprise FMCG Flow:
// Draft → Confirmed (reserve stock) → Approved (manager) → Dispatched (stock deducted) → Delivered → Invoiced
const WORKFLOW_STEPS = ['draft', 'confirmed', 'approved', 'dispatched', 'delivered', 'invoiced'];

const WORKFLOW_ACTIONS: Record<string, { label: string; action: string; variant: string; icon: any }[]> = {
  draft:      [
    { label: 'Confirm Order', action: 'confirm',  variant: 'violet', icon: CheckCircle },
  ],
  confirmed:  [
    { label: 'Approve',       action: 'approve',  variant: 'green',  icon: CheckCircle },
  ],
  approved:   [
    { label: 'Dispatch',      action: 'dispatch', variant: 'purple', icon: Truck },
  ],
  dispatched: [
    { label: 'Mark Delivered', action: 'deliver', variant: 'green',  icon: Truck },
    { label: 'Create Invoice', action: 'invoice', variant: 'violet', icon: FileText },
  ],
  delivered:  [
    { label: 'Create Invoice', action: 'invoice', variant: 'violet', icon: FileText },
  ],
};

const CANCEL_ALLOWED = ['draft', 'confirmed', 'approved'];

const VARIANT_CLASSES: Record<string, string> = {
  violet: 'bg-violet-600 hover:bg-violet-700 text-white',
  green:  'bg-emerald-600 hover:bg-emerald-700 text-white',
  purple: 'bg-purple-600 hover:bg-purple-700 text-[#101828]',
  red:    'bg-red-500 hover:bg-red-600 text-white',
};

export default function SalesOrderDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router  = useRouter();
  const qc      = useQueryClient();

  const { data: order, isLoading } = useQuery({
    queryKey: ['order', id],
    queryFn:  () => api.get(`/sales/orders/${id}`).then(r => r.data),
  });

  const actionMutation = useMutation({
    mutationFn: async (action: string) => {
      if (action === 'invoice') {
        const res = await api.post(`/sales/invoices/from-order/${id}`);
        router.push(`/sales/invoices/${res.data.id}`);
        return;
      }
      return api.post(`/sales/orders/${id}/${action}`);
    },
    onSuccess: (_: any, action: string) => {
      if (action !== 'invoice') {
        qc.invalidateQueries({ queryKey: ['order', id] });
        toast.success('Order updated');
      }
    },
    onError: (e: any) => toast.error(getErrorMessage(e)),
  });

  if (isLoading) return (
    <div className="space-y-4 max-w-4xl">
      {[1,2,3].map(i => <div key={i} className="h-24 rounded-xl skeleton" />)}
    </div>
  );
  if (!order) return <div className="text-gray-500">Order not found</div>;

  const actions      = WORKFLOW_ACTIONS[order.status] || [];
  const canCancel    = CANCEL_ALLOWED.includes(order.status);
  const currentStep  = WORKFLOW_STEPS.indexOf(order.status);

  return (
    <div className="max-w-4xl space-y-5">

      {/* Header */}
      <div className="flex items-center gap-4">
        <button onClick={() => router.back()}
          className="p-2 hover:bg-gray-100 rounded-xl transition-colors">
          <ArrowLeft className="w-5 h-5 text-gray-500" />
        </button>
        <div className="flex-1">
          <div className="flex items-center gap-3 flex-wrap">
            <h1 className="text-2xl font-bold text-gray-900 font-mono">{order.order_number || order.number}</h1>
            <StatusBadge status={order.status} />
          </div>
          <p className="text-sm text-gray-500 mt-0.5">
            {order.customer?.name || order.customer_name || '—'}
          </p>
        </div>

        {/* Action Buttons */}
        <div className="flex items-center gap-2 flex-wrap justify-end">
          {canCancel && (
            <button
              onClick={() => actionMutation.mutate('cancel')}
              disabled={actionMutation.isPending}
              className="flex items-center gap-1.5 px-3 py-2 text-sm font-medium text-red-500 border border-red-200 rounded-xl hover:bg-red-50 disabled:opacity-50 transition-colors"
            >
              <XCircle className="w-4 h-4" /> Cancel
            </button>
          )}
          {actions.map(({ label, action, variant, icon: Icon }) => (
            <motion.button
              key={action}
              whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.97 }}
              onClick={() => actionMutation.mutate(action)}
              disabled={actionMutation.isPending}
              className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold disabled:opacity-50 transition-colors ${VARIANT_CLASSES[variant]}`}
            >
              <Icon className="w-4 h-4" />
              {actionMutation.isPending ? 'Processing…' : label}
            </motion.button>
          ))}
        </div>
      </div>

      {/* Progress Stepper */}
      {order.status !== 'cancelled' && (
        <div className="bg-white rounded-2xl border border-gray-100 p-5 shadow-sm">
          <p className="text-xs font-bold text-gray-400 uppercase tracking-widest mb-4">Order Progress</p>
          <div className="flex items-center gap-0">
            {WORKFLOW_STEPS.map((step, i) => {
              const done    = i < currentStep;
              const active  = i === currentStep;
              const labels: Record<string, string> = {
                draft: 'Draft', confirmed: 'Confirmed', approved: 'Approved',
                dispatched: 'Dispatched', delivered: 'Delivered', invoiced: 'Invoiced',
              };
              return (
                <div key={step} className="flex items-center flex-1 last:flex-none">
                  <div className="flex flex-col items-center">
                    <div className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold transition-all ${
                      done   ? 'bg-violet-600 text-white' :
                      active ? 'bg-violet-100 text-violet-700 ring-2 ring-violet-400 ring-offset-2' :
                               'bg-gray-100 text-gray-400'
                    }`}>
                      {done ? <CheckCircle className="w-4 h-4" /> : i + 1}
                    </div>
                    <span className={`text-[10px] mt-1.5 font-medium whitespace-nowrap ${
                      active ? 'text-violet-600' : done ? 'text-gray-500' : 'text-gray-700'
                    }`}>{labels[step]}</span>
                  </div>
                  {i < WORKFLOW_STEPS.length - 1 && (
                    <div className={`h-0.5 flex-1 mx-1 mb-4 ${i < currentStep ? 'bg-violet-400' : 'bg-gray-200'}`} />
                  )}
                </div>
              );
            })}
          </div>

          {/* Next step hint */}
          {actions.length > 0 && order.status !== 'invoiced' && (
            <p className="text-xs text-violet-500 mt-3 font-medium">
              → Next: click <strong>{actions[0].label}</strong> button above to proceed
            </p>
          )}
        </div>
      )}

      {/* Info Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          { label: 'Order Date',     value: formatDate(order.order_date),    icon: Calendar },
          { label: 'Delivery Date',  value: order.delivery_date ? formatDate(order.delivery_date) : '—', icon: Truck },
          { label: 'Warehouse',      value: order.warehouse?.name || '—',    icon: Building2 },
          { label: 'Customer',       value: order.customer?.name || order.customer_name || '—', icon: User },
        ].map(({ label, value, icon: Icon }) => (
          <div key={label} className="bg-white rounded-xl border border-gray-100 p-4 shadow-sm">
            <div className="flex items-center gap-1.5 mb-1">
              <Icon className="h-3.5 w-3.5 text-violet-400" />
              <p className="text-[10px] text-gray-400 uppercase tracking-wide font-semibold">{label}</p>
            </div>
            <p className="font-semibold text-gray-800 text-sm truncate">{value}</p>
          </div>
        ))}
      </div>

      {/* Order Items */}
      <div className="bg-white rounded-2xl border border-gray-100 overflow-hidden shadow-sm">
        <div className="px-5 py-4 border-b border-gray-100 flex items-center gap-2">
          <Package className="h-4 w-4 text-violet-500" />
          <h2 className="font-bold text-gray-800 text-sm">Order Items</h2>
        </div>
        <table className="w-full text-sm">
          <thead className="bg-gray-50">
            <tr>
              {['Product', 'Qty', 'Unit Price', 'Disc%', 'Tax%', 'Total'].map(h => (
                <th key={h} className={`px-4 py-3 text-xs font-semibold text-gray-400 uppercase tracking-wide ${h === 'Product' ? 'text-left' : 'text-right'}`}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-50">
            {order.items?.map((item: any, i: number) => (
              <motion.tr key={item.id}
                initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.05 }}>
                <td className="px-4 py-3">
                  <p className="font-medium text-gray-900">{item.product?.name || item.product_name || '—'}</p>
                  <p className="text-xs text-gray-400 font-mono">{item.product?.sku || item.product_sku || ''}</p>
                </td>
                <td className="px-4 py-3 text-right font-semibold">{item.quantity_ordered ?? item.quantity}</td>
                <td className="px-4 py-3 text-right">{formatCurrency(item.unit_price)}</td>
                <td className="px-4 py-3 text-right">{item.discount_percent ? `${item.discount_percent}%` : '—'}</td>
                <td className="px-4 py-3 text-right">{item.tax_percent ? `${item.tax_percent}%` : '—'}</td>
                <td className="px-4 py-3 text-right font-bold text-violet-600">{formatCurrency(item.line_total)}</td>
              </motion.tr>
            ))}
          </tbody>
        </table>

        {/* Totals */}
        <div className="border-t border-gray-100 px-5 py-4 flex justify-end">
          <div className="space-y-1.5 min-w-56">
            <div className="flex justify-between text-sm text-gray-500">
              <span>Subtotal</span><span>{formatCurrency(order.subtotal)}</span>
            </div>
            {order.discount_amount > 0 && (
              <div className="flex justify-between text-sm text-red-500">
                <span>Discount</span><span>-{formatCurrency(order.discount_amount)}</span>
              </div>
            )}
            <div className="flex justify-between text-sm text-gray-500">
              <span>Tax (GST)</span><span>{formatCurrency(order.tax_amount)}</span>
            </div>
            {order.freight_charges > 0 && (
              <div className="flex justify-between text-sm text-gray-500">
                <span>Freight</span><span>{formatCurrency(order.freight_charges)}</span>
              </div>
            )}
            <div className="flex justify-between font-bold text-base border-t border-gray-100 pt-2 mt-1">
              <span>Total</span>
              <span className="text-violet-600 text-lg">{formatCurrency(order.total_amount)}</span>
            </div>
          </div>
        </div>
      </div>

      {order.notes && (
        <div className="bg-amber-50 border border-amber-200 rounded-xl p-4">
          <p className="text-xs font-semibold text-amber-600 uppercase tracking-wide mb-1">Notes</p>
          <p className="text-sm text-amber-800">{order.notes}</p>
        </div>
      )}
    </div>
  );
}

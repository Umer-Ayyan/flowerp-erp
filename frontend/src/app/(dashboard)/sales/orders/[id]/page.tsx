'use client';

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useParams, useRouter } from 'next/navigation';
import { api } from '@/lib/api';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { formatCurrency, formatDate } from '@/lib/utils';
import { ArrowLeft, CheckCircle, Truck, Package, FileText } from 'lucide-react';
import toast from 'react-hot-toast';

const WORKFLOW_ACTIONS: Record<string, { label: string; action: string; color: string; icon: any }[]> = {
  draft:      [{ label: 'Confirm Order',     action: 'confirm',           color: 'bg-violet-600', icon: CheckCircle }],
  confirmed:  [{ label: 'Approve',           action: 'approve',           color: 'bg-green-600',  icon: CheckCircle }],
  approved:   [{ label: 'Start Picking',     action: 'start-picking',     color: 'bg-orange-500', icon: Package }],
  picking:    [{ label: 'Complete Picking',  action: 'complete-picking',  color: 'bg-orange-600', icon: Package }],
  picked:     [{ label: 'Dispatch',          action: 'dispatch',          color: 'bg-purple-600', icon: Truck }],
  dispatched: [{ label: 'Mark Delivered',    action: 'deliver',           color: 'bg-green-600',  icon: Truck }],
  delivered:  [{ label: 'Create Invoice',    action: 'invoice',           color: 'bg-violet-700', icon: FileText }],
};

export default function SalesOrderDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const qc = useQueryClient();

  const { data: order, isLoading } = useQuery({
    queryKey: ['order', id],
    queryFn: async () => (await api.get(`/sales/orders/${id}`)).data,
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
        toast.success('Updated successfully');
      }
    },
    onError: (e: any) => toast.error(e.response?.data?.detail || 'Action failed'),
  });

  if (isLoading) return <div className="animate-pulse h-64 bg-slate-100 rounded-xl" />;
  if (!order) return <div>Not found</div>;

  const actions = WORKFLOW_ACTIONS[order.status] || [];

  return (
    <div className="max-w-4xl">
      <div className="flex items-center gap-4 mb-6">
        <button onClick={() => router.back()} className="p-2 hover:bg-slate-100 rounded-lg">
          <ArrowLeft className="w-5 h-5" />
        </button>
        <div className="flex-1">
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-bold text-slate-900">{order.order_number}</h1>
            <StatusBadge status={order.status} />
          </div>
          <p className="text-sm text-slate-500 mt-1">Customer: {order.customer?.name}</p>
        </div>
        <div className="flex gap-2">
          {actions.map(({ label, action, color, icon: Icon }) => (
            <button
              key={action}
              onClick={() => actionMutation.mutate(action)}
              disabled={actionMutation.isPending}
              className={`flex items-center gap-2 ${color} text-white px-4 py-2 rounded-lg text-sm font-medium hover:opacity-90 disabled:opacity-50`}
            >
              <Icon className="w-4 h-4" /> {label}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-4 gap-4 mb-6">
        {[
          { label: 'Order Date', value: formatDate(order.order_date) },
          { label: 'Delivery Date', value: order.delivery_date ? formatDate(order.delivery_date) : '—' },
          { label: 'Warehouse', value: order.warehouse?.name || '—' },
          { label: 'Route', value: order.route?.name || '—' },
        ].map(({ label, value }) => (
          <div key={label} className="bg-white rounded-xl border border-slate-200 p-4">
            <p className="text-xs text-slate-500 uppercase mb-1">{label}</p>
            <p className="font-medium text-slate-800">{value}</p>
          </div>
        ))}
      </div>

      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden mb-6">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 border-b border-slate-200">
            <tr>
              <th className="px-4 py-3 text-left text-xs font-semibold text-slate-500 uppercase">Product</th>
              <th className="px-4 py-3 text-right text-xs font-semibold text-slate-500 uppercase">Qty</th>
              <th className="px-4 py-3 text-right text-xs font-semibold text-slate-500 uppercase">Unit Price</th>
              <th className="px-4 py-3 text-right text-xs font-semibold text-slate-500 uppercase">Discount</th>
              <th className="px-4 py-3 text-right text-xs font-semibold text-slate-500 uppercase">Tax</th>
              <th className="px-4 py-3 text-right text-xs font-semibold text-slate-500 uppercase">Line Total</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {order.items?.map((item: any) => (
              <tr key={item.id}>
                <td className="px-4 py-3">
                  <p className="font-medium">{item.product?.name}</p>
                  <p className="text-xs text-slate-400">{item.product?.sku}</p>
                </td>
                <td className="px-4 py-3 text-right">{item.quantity_ordered ?? item.quantity}</td>
                <td className="px-4 py-3 text-right">{formatCurrency(item.unit_price)}</td>
                <td className="px-4 py-3 text-right">{item.discount_percent ? `${item.discount_percent}%` : '—'}</td>
                <td className="px-4 py-3 text-right">{item.tax_percent ? `${item.tax_percent}%` : '—'}</td>
                <td className="px-4 py-3 text-right font-medium">{formatCurrency(item.line_total)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className="border-t border-slate-200 px-4 py-4 flex justify-end">
          <div className="text-sm space-y-1 min-w-48">
            <div className="flex justify-between"><span className="text-slate-500">Subtotal</span><span>{formatCurrency(order.subtotal)}</span></div>
            <div className="flex justify-between"><span className="text-slate-500">Discount</span><span>-{formatCurrency(order.discount_amount)}</span></div>
            <div className="flex justify-between"><span className="text-slate-500">Tax (GST)</span><span>{formatCurrency(order.tax_amount)}</span></div>
            <div className="flex justify-between font-bold text-base border-t pt-2"><span>Total</span><span>{formatCurrency(order.total_amount)}</span></div>
          </div>
        </div>
      </div>
    </div>
  );
}

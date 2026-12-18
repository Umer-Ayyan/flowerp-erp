'use client';

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useParams, useRouter } from 'next/navigation';
import { api } from '@/lib/api';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { formatCurrency, formatDate } from '@/lib/utils';
import { ArrowLeft, CheckCircle, Send, FileDown } from 'lucide-react';
import toast from 'react-hot-toast';

export default function PurchaseOrderDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const qc = useQueryClient();

  const { data: po, isLoading } = useQuery({
    queryKey: ['po', id],
    queryFn: async () => (await api.get(`/purchasing/purchase-orders/${id}`)).data,
  });

  const actionMutation = useMutation({
    mutationFn: (action: string) => api.post(`/purchasing/purchase-orders/${id}/${action}`),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['po', id] }); toast.success('Updated successfully'); },
    onError: (e: any) => toast.error(e.response?.data?.detail || 'Action failed'),
  });

  if (isLoading) return <div className="animate-pulse h-64 bg-slate-100 rounded-xl" />;
  if (!po) return <div>Not found</div>;

  return (
    <div className="max-w-4xl">
      <div className="flex items-center gap-4 mb-6">
        <button onClick={() => router.back()} className="p-2 hover:bg-slate-100 rounded-lg">
          <ArrowLeft className="w-5 h-5" />
        </button>
        <div className="flex-1">
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-bold text-slate-900">{po.number}</h1>
            <StatusBadge status={po.status} />
          </div>
          <p className="text-sm text-slate-500 mt-1">Vendor: {po.vendor?.name}</p>
        </div>
        <div className="flex gap-2">
          {po.status === 'DRAFT' && (
            <button
              onClick={() => actionMutation.mutate('submit')}
              className="flex items-center gap-2 bg-yellow-500 text-[#101828] px-4 py-2 rounded-lg text-sm font-medium hover:bg-yellow-600"
            >
              <Send className="w-4 h-4" /> Submit
            </button>
          )}
          {po.status === 'SUBMITTED' && (
            <button
              onClick={() => actionMutation.mutate('approve')}
              className="flex items-center gap-2 bg-green-600 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-green-700"
            >
              <CheckCircle className="w-4 h-4" /> Approve
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-3 gap-4 mb-6">
        <div className="bg-white rounded-xl border border-slate-200 p-4">
          <p className="text-xs text-slate-500 uppercase mb-1">Order Date</p>
          <p className="font-medium">{formatDate(po.order_date)}</p>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-4">
          <p className="text-xs text-slate-500 uppercase mb-1">Expected Date</p>
          <p className="font-medium">{po.expected_date ? formatDate(po.expected_date) : '—'}</p>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-4">
          <p className="text-xs text-slate-500 uppercase mb-1">Warehouse</p>
          <p className="font-medium">{po.warehouse?.name || '—'}</p>
        </div>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden mb-6">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 border-b border-slate-200">
            <tr>
              <th className="px-4 py-3 text-left text-xs font-semibold text-slate-500 uppercase">Product</th>
              <th className="px-4 py-3 text-right text-xs font-semibold text-slate-500 uppercase">Ordered</th>
              <th className="px-4 py-3 text-right text-xs font-semibold text-slate-500 uppercase">Received</th>
              <th className="px-4 py-3 text-right text-xs font-semibold text-slate-500 uppercase">Unit Price</th>
              <th className="px-4 py-3 text-right text-xs font-semibold text-slate-500 uppercase">Total</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {po.items?.map((item: any) => (
              <tr key={item.id}>
                <td className="px-4 py-3">
                  <p className="font-medium">{item.product?.name}</p>
                  <p className="text-xs text-slate-400">{item.product?.sku}</p>
                </td>
                <td className="px-4 py-3 text-right">{item.quantity_ordered}</td>
                <td className="px-4 py-3 text-right text-green-700">{item.quantity_received}</td>
                <td className="px-4 py-3 text-right">{formatCurrency(item.unit_price)}</td>
                <td className="px-4 py-3 text-right font-medium">{formatCurrency(item.line_total)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className="border-t border-slate-200 px-4 py-4 flex justify-end gap-8 text-sm">
          <div className="text-right space-y-1">
            <div className="flex justify-between gap-8"><span className="text-slate-500">Subtotal</span><span>{formatCurrency(po.subtotal)}</span></div>
            <div className="flex justify-between gap-8"><span className="text-slate-500">Tax</span><span>{formatCurrency(po.tax_amount)}</span></div>
            <div className="flex justify-between gap-8 font-bold text-base border-t pt-1"><span>Total</span><span>{formatCurrency(po.total_amount)}</span></div>
          </div>
        </div>
      </div>

      {po.notes && (
        <div className="bg-slate-50 rounded-xl p-4 text-sm text-slate-600">
          <span className="font-medium">Notes: </span>{po.notes}
        </div>
      )}
    </div>
  );
}

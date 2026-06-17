'use client';

import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useParams, useRouter } from 'next/navigation';
import { api } from '@/lib/api';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { formatCurrency, formatDate } from '@/lib/utils';
import { ArrowLeft, FileDown, CreditCard } from 'lucide-react';
import toast from 'react-hot-toast';

async function downloadPDF(invoiceId: string, invoiceNumber: string) {
  try {
    const res = await api.get(`/sales/invoices/${invoiceId}/pdf`, { responseType: 'blob' });
    const url = URL.createObjectURL(new Blob([res.data], { type: 'application/pdf' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `invoice-${invoiceNumber}.pdf`;
    a.click();
    URL.revokeObjectURL(url);
  } catch {
    toast.error('Failed to download PDF');
  }
}

export default function InvoiceDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const qc = useQueryClient();
  const [showPayment, setShowPayment] = useState(false);
  const [payAmount, setPayAmount] = useState('');
  const [payMethod, setPayMethod] = useState('cash');

  const { data: invoice, isLoading } = useQuery({
    queryKey: ['invoice', id],
    queryFn: async () => (await api.get(`/sales/invoices/${id}`)).data,
  });

  const paymentMutation = useMutation({
    mutationFn: () => api.post('/finance/payments', {
      invoice_id: id,
      amount: parseFloat(payAmount),
      payment_method: payMethod,
      payment_date: new Date().toISOString().split('T')[0],
      payment_type: 'receipt',
    }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['invoice', id] });
      setShowPayment(false);
      setPayAmount('');
      toast.success('Payment recorded');
    },
    onError: (e: any) => toast.error(e.response?.data?.detail || 'Payment failed'),
  });

  if (isLoading) return <div className="animate-pulse h-64 bg-slate-100 rounded-xl" />;
  if (!invoice) return <div>Not found</div>;

  return (
    <div className="max-w-4xl">
      <div className="flex items-center gap-4 mb-6">
        <button onClick={() => router.back()} className="p-2 hover:bg-slate-100 rounded-lg">
          <ArrowLeft className="w-5 h-5" />
        </button>
        <div className="flex-1">
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-bold">{invoice.number}</h1>
            <StatusBadge status={invoice.status} />
          </div>
          <p className="text-sm text-slate-500 mt-1">Customer: {invoice.customer?.name}</p>
        </div>
        <div className="flex gap-2">
          <button
            onClick={() => downloadPDF(id, invoice.number)}
            className="flex items-center gap-2 border border-slate-200 text-slate-700 px-4 py-2 rounded-lg text-sm hover:bg-slate-50"
          >
            <FileDown className="w-4 h-4" /> Download PDF
          </button>
          {invoice.balance_due > 0 && (
            <button
              onClick={() => setShowPayment(true)}
              className="flex items-center gap-2 bg-green-600 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-green-700"
            >
              <CreditCard className="w-4 h-4" /> Record Payment
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-3 gap-4 mb-6">
        {[
          { label: 'Invoice Date', value: formatDate(invoice.invoice_date) },
          { label: 'Due Date', value: invoice.due_date ? formatDate(invoice.due_date) : '—' },
          { label: 'Payment Terms', value: `${invoice.customer?.payment_terms_days || 30} days` },
        ].map(({ label, value }) => (
          <div key={label} className="bg-white rounded-xl border border-slate-200 p-4">
            <p className="text-xs text-slate-500 uppercase mb-1">{label}</p>
            <p className="font-medium">{value}</p>
          </div>
        ))}
      </div>

      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden mb-6">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 border-b border-slate-200">
            <tr>
              <th className="px-4 py-3 text-left text-xs font-semibold text-slate-500 uppercase">Description</th>
              <th className="px-4 py-3 text-right text-xs font-semibold text-slate-500 uppercase">Qty</th>
              <th className="px-4 py-3 text-right text-xs font-semibold text-slate-500 uppercase">Unit Price</th>
              <th className="px-4 py-3 text-right text-xs font-semibold text-slate-500 uppercase">Discount</th>
              <th className="px-4 py-3 text-right text-xs font-semibold text-slate-500 uppercase">Tax</th>
              <th className="px-4 py-3 text-right text-xs font-semibold text-slate-500 uppercase">Amount</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {invoice.items?.map((item: any) => (
              <tr key={item.id}>
                <td className="px-4 py-3">
                  <p className="font-medium">{item.description || item.product?.name}</p>
                  {item.product?.sku && <p className="text-xs text-slate-400">{item.product.sku}</p>}
                </td>
                <td className="px-4 py-3 text-right">{item.quantity}</td>
                <td className="px-4 py-3 text-right">{formatCurrency(item.unit_price)}</td>
                <td className="px-4 py-3 text-right">{item.discount_percent ? `${item.discount_percent}%` : '—'}</td>
                <td className="px-4 py-3 text-right">{item.tax_percent ? `${item.tax_percent}%` : '—'}</td>
                <td className="px-4 py-3 text-right font-medium">{formatCurrency(item.line_total)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className="border-t border-slate-200 px-4 py-4 flex justify-end">
          <div className="text-sm space-y-1.5 min-w-56">
            <div className="flex justify-between"><span className="text-slate-500">Subtotal</span><span>{formatCurrency(invoice.subtotal)}</span></div>
            <div className="flex justify-between"><span className="text-slate-500">Discount</span><span>-{formatCurrency(invoice.discount_amount)}</span></div>
            <div className="flex justify-between"><span className="text-slate-500">Tax (GST)</span><span>{formatCurrency(invoice.tax_amount)}</span></div>
            {invoice.freight_charges > 0 && <div className="flex justify-between"><span className="text-slate-500">Freight</span><span>{formatCurrency(invoice.freight_charges)}</span></div>}
            <div className="flex justify-between font-bold text-base border-t pt-2"><span>Total</span><span>{formatCurrency(invoice.total_amount)}</span></div>
            <div className="flex justify-between text-green-700"><span>Paid</span><span>{formatCurrency(invoice.paid_amount)}</span></div>
            <div className="flex justify-between font-bold text-red-600 border-t pt-1 text-base"><span>Balance Due</span><span>{formatCurrency(invoice.balance_due)}</span></div>
          </div>
        </div>
      </div>

      {showPayment && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50">
          <div className="bg-white rounded-2xl p-6 w-full max-w-md shadow-xl">
            <h3 className="text-lg font-bold mb-4">Record Payment</h3>
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Amount (PKR)</label>
                <input
                  type="number"
                  value={payAmount}
                  onChange={(e) => setPayAmount(e.target.value)}
                  placeholder={String(invoice.balance_due)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-violet-500"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Payment Method</label>
                <select
                  value={payMethod}
                  onChange={(e) => setPayMethod(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-violet-500"
                >
                  <option value="cash">Cash</option>
                  <option value="bank_transfer">Bank Transfer</option>
                  <option value="cheque">Cheque</option>
                  <option value="online">Online Payment</option>
                </select>
              </div>
            </div>
            <div className="flex gap-3 mt-6">
              <button onClick={() => setShowPayment(false)} className="flex-1 px-4 py-2 border border-slate-200 rounded-lg text-sm hover:bg-slate-50">Cancel</button>
              <button
                onClick={() => paymentMutation.mutate()}
                disabled={!payAmount || paymentMutation.isPending}
                className="flex-1 px-4 py-2 bg-green-600 text-white rounded-lg text-sm font-medium hover:bg-green-700 disabled:opacity-50"
              >
                {paymentMutation.isPending ? 'Saving...' : 'Record Payment'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

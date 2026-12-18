'use client';

import { useState, useEffect } from 'react';
import { Plus, Eye, FileText, Send, Trash2 } from 'lucide-react';
import { api } from '@/lib/api';
import { PageHeader } from '@/components/ui/PageHeader';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';

interface LineItem {
  product: string;
  qty: number;
  price: number;
  discount: number;
}

interface Quotation {
  id: string;
  number: string;
  customer: { id: string; name: string };
  date: string;
  valid_until: string;
  total_amount: number;
  status: 'draft' | 'sent' | 'accepted' | 'rejected' | 'expired';
}

const STATUS_COLORS: Record<string, string> = {
  draft: 'bg-gray-500/10 text-gray-400 border-gray-500/20',
  sent: 'bg-blue-500/10 text-blue-400 border-blue-500/20',
  accepted: 'bg-green-500/10 text-green-400 border-green-500/20',
  rejected: 'bg-red-500/10 text-red-400 border-red-500/20',
  expired: 'bg-orange-500/10 text-orange-400 border-orange-500/20',
};

function calcLineTotal(item: LineItem) {
  return item.qty * item.price * (1 - item.discount / 100);
}

export default function QuotationsPage() {
  const [quotations, setQuotations] = useState<Quotation[]>([]);
  const [loading, setLoading] = useState(true);
  const [newOpen, setNewOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  const [customer, setCustomer] = useState('');
  const [customerId, setCustomerId] = useState('');
  const [customers, setCustomers] = useState<{ id: string; name: string }[]>([]);
  const [validUntil, setValidUntil] = useState('');
  const [notes, setNotes] = useState('');
  const [items, setItems] = useState<LineItem[]>([{ product: '', qty: 1, price: 0, discount: 0 }]);

  useEffect(() => {
    api.get('/sales/quotations')
      .then(r => setQuotations(r.data?.items || r.data || []))
      .catch(() => setQuotations([]))
      .finally(() => setLoading(false));

    api.get('/sales/customers?page_size=100')
      .then(r => setCustomers(r.data?.items || r.data || []))
      .catch(() => {});
  }, []);

  const subtotal = items.reduce((s, i) => s + calcLineTotal(i), 0);
  const discountTotal = items.reduce((s, i) => s + (i.qty * i.price * i.discount / 100), 0);
  const tax = subtotal * 0.1;
  const grandTotal = subtotal + tax;

  function addItem() {
    setItems(prev => [...prev, { product: '', qty: 1, price: 0, discount: 0 }]);
  }

  function updateItem(idx: number, field: keyof LineItem, value: string | number) {
    setItems(prev => prev.map((item, i) => i === idx ? { ...item, [field]: value } : item));
  }

  function removeItem(idx: number) {
    setItems(prev => prev.filter((_, i) => i !== idx));
  }

  function handleSave() {
    setSaving(true);
    api.post('/sales/quotations', { customer_id: customerId, valid_until: validUntil, notes, items })
      .then(r => {
        setQuotations(prev => [r.data, ...prev]);
        setNewOpen(false);
        resetForm();
      })
      .catch(() => {})
      .finally(() => setSaving(false));
  }

  function resetForm() {
    setCustomer(''); setCustomerId(''); setValidUntil(''); setNotes('');
    setItems([{ product: '', qty: 1, price: 0, discount: 0 }]);
  }

  function convertToInvoice(q: Quotation) {
    api.post('/sales/invoices', { quotation_id: q.id, customer_id: q.customer.id, total_amount: q.total_amount })
      .then(() => alert('Converted to invoice successfully'))
      .catch(() => alert('Failed to convert'));
  }

  function markSent(id: string) {
    api.patch(`/sales/quotations/${id}`, { status: 'sent' })
      .then(() => setQuotations(prev => prev.map(q => q.id === id ? { ...q, status: 'sent' } : q)))
      .catch(() => {});
  }

  function deleteQuotation(id: string) {
    if (!confirm('Delete this quotation?')) return;
    api.delete(`/sales/quotations/${id}`)
      .then(() => setQuotations(prev => prev.filter(q => q.id !== id)))
      .catch(() => {});
  }

  return (
    <div>
      <PageHeader
        title="Quotations"
        subtitle="Manage sales quotations and convert to invoices"
        actions={
          <Button variant="primary" icon={<Plus className="w-4 h-4" />} onClick={() => setNewOpen(true)}>
            New Quotation
          </Button>
        }
      />

      <div className="bg-white border border-gray-200 rounded-2xl overflow-hidden">
        {loading ? (
          <div className="py-16 text-center text-gray-400">Loading...</div>
        ) : quotations.length === 0 ? (
          <div className="py-16 text-center">
            <FileText className="w-10 h-10 text-gray-600 mx-auto mb-3" />
            <p className="text-[#101828] font-medium">No quotations yet</p>
            <p className="text-gray-400 text-sm mt-1">Create your first quotation to get started</p>
          </div>
        ) : (
          <table className="w-full">
            <thead>
              <tr className="text-left text-xs text-gray-400 border-b border-gray-200">
                <th className="px-6 py-3 font-medium">Quote #</th>
                <th className="px-6 py-3 font-medium">Customer</th>
                <th className="px-6 py-3 font-medium">Date</th>
                <th className="px-6 py-3 font-medium">Valid Until</th>
                <th className="px-6 py-3 font-medium">Amount</th>
                <th className="px-6 py-3 font-medium">Status</th>
                <th className="px-6 py-3 font-medium">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200">
              {quotations.map(q => (
                <tr key={q.id} className="hover:bg-gray-50 transition-colors">
                  <td className="px-6 py-4 font-mono text-sm font-semibold text-blue-400">{q.number}</td>
                  <td className="px-6 py-4 text-[#101828] text-sm">{q.customer?.name || '-'}</td>
                  <td className="px-6 py-4 text-gray-400 text-sm">{q.date}</td>
                  <td className="px-6 py-4 text-gray-400 text-sm">{q.valid_until}</td>
                  <td className="px-6 py-4 text-[#101828] text-sm font-medium">
                    {Number(q.total_amount).toLocaleString('en-PK', { style: 'currency', currency: 'PKR' })}
                  </td>
                  <td className="px-6 py-4">
                    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border capitalize ${STATUS_COLORS[q.status] || STATUS_COLORS.draft}`}>
                      {q.status}
                    </span>
                  </td>
                  <td className="px-6 py-4">
                    <div className="flex items-center gap-1">
                      <button className="p-1.5 rounded hover:bg-gray-100 text-gray-400 hover:text-[#101828]" title="View">
                        <Eye className="w-4 h-4" />
                      </button>
                      <button onClick={() => convertToInvoice(q)} className="p-1.5 rounded hover:bg-gray-100 text-gray-400 hover:text-green-400" title="Convert to Invoice">
                        <FileText className="w-4 h-4" />
                      </button>
                      <button onClick={() => markSent(q.id)} className="p-1.5 rounded hover:bg-gray-100 text-gray-400 hover:text-blue-400" title="Mark Sent">
                        <Send className="w-4 h-4" />
                      </button>
                      <button onClick={() => deleteQuotation(q.id)} className="p-1.5 rounded hover:bg-red-500/10 text-gray-400 hover:text-red-400" title="Delete">
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      <Modal open={newOpen} onClose={() => { setNewOpen(false); resetForm(); }} title="New Quotation" size="xl"
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => { setNewOpen(false); resetForm(); }}>Cancel</Button>
            <Button variant="primary" onClick={handleSave} loading={saving}>Save Quotation</Button>
          </div>
        }
      >
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Customer</label>
              <input
                list="customer-list"
                value={customer}
                onChange={e => {
                  setCustomer(e.target.value);
                  const found = customers.find(c => c.name === e.target.value);
                  if (found) setCustomerId(found.id);
                }}
                placeholder="Search customer..."
                className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
              <datalist id="customer-list">
                {customers.map(c => <option key={c.id} value={c.name} />)}
              </datalist>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Valid Until</label>
              <input
                type="date"
                value={validUntil}
                onChange={e => setValidUntil(e.target.value)}
                className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
          </div>

          {/* Line items */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="text-sm font-medium text-gray-700">Line Items</label>
              <button onClick={addItem} className="text-blue-600 text-xs font-medium hover:underline">+ Add Row</button>
            </div>
            <div className="border border-gray-200 rounded-lg overflow-hidden">
              <table className="w-full text-sm">
                <thead className="bg-gray-50">
                  <tr className="text-left text-xs text-gray-500">
                    <th className="px-3 py-2">Product</th>
                    <th className="px-3 py-2 w-20">Qty</th>
                    <th className="px-3 py-2 w-28">Price</th>
                    <th className="px-3 py-2 w-24">Disc%</th>
                    <th className="px-3 py-2 w-28">Total</th>
                    <th className="px-3 py-2 w-10"></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {items.map((item, idx) => (
                    <tr key={idx}>
                      <td className="px-2 py-1.5">
                        <input
                          value={item.product}
                          onChange={e => updateItem(idx, 'product', e.target.value)}
                          placeholder="Product name"
                          className="w-full border-0 focus:outline-none text-sm px-1"
                        />
                      </td>
                      <td className="px-2 py-1.5">
                        <input type="number" min="1" value={item.qty} onChange={e => updateItem(idx, 'qty', Number(e.target.value))}
                          className="w-full border-0 focus:outline-none text-sm px-1" />
                      </td>
                      <td className="px-2 py-1.5">
                        <input type="number" min="0" value={item.price} onChange={e => updateItem(idx, 'price', Number(e.target.value))}
                          className="w-full border-0 focus:outline-none text-sm px-1" />
                      </td>
                      <td className="px-2 py-1.5">
                        <input type="number" min="0" max="100" value={item.discount} onChange={e => updateItem(idx, 'discount', Number(e.target.value))}
                          className="w-full border-0 focus:outline-none text-sm px-1" />
                      </td>
                      <td className="px-2 py-1.5 text-gray-700 font-medium">
                        {calcLineTotal(item).toFixed(2)}
                      </td>
                      <td className="px-2 py-1.5">
                        {items.length > 1 && (
                          <button onClick={() => removeItem(idx)} className="text-gray-400 hover:text-red-500 text-xs">✕</button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Totals */}
          <div className="bg-gray-50 rounded-lg p-4 space-y-2 text-sm">
            <div className="flex justify-between text-gray-600"><span>Subtotal</span><span>{subtotal.toFixed(2)}</span></div>
            <div className="flex justify-between text-gray-600"><span>Discount</span><span>-{discountTotal.toFixed(2)}</span></div>
            <div className="flex justify-between text-gray-600"><span>Tax (10%)</span><span>{tax.toFixed(2)}</span></div>
            <div className="flex justify-between font-semibold text-gray-900 border-t pt-2"><span>Grand Total</span><span>{grandTotal.toFixed(2)}</span></div>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Notes</label>
            <textarea
              value={notes}
              onChange={e => setNotes(e.target.value)}
              rows={3}
              placeholder="Additional notes..."
              className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none"
            />
          </div>
        </div>
      </Modal>
    </div>
  );
}

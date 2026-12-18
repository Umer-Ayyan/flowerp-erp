'use client';

import { useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { PageHeader } from '@/components/ui/PageHeader';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { Plus, Trash2, Printer } from 'lucide-react';
import toast from 'react-hot-toast';

interface BillLine {
  description: string;
  category: string;
  qty: string;
  unit_price: string;
}

const emptyLine = (): BillLine => ({ description: '', category: 'consultation', qty: '1', unit_price: '' });

export default function BillingPage() {
  const [bills, setBills] = useState<any[]>([]);
  const [patients, setPatients] = useState<any[]>([]);
  const [showModal, setShowModal] = useState(false);
  const [showPayModal, setShowPayModal] = useState(false);
  const [showPrintModal, setShowPrintModal] = useState(false);
  const [activeBill, setActiveBill] = useState<any>(null);
  const [form, setForm] = useState({ patient_id: '', notes: '', discount: '0', tax: '0' });
  const [lines, setLines] = useState<BillLine[]>([emptyLine()]);
  const [payAmount, setPayAmount] = useState('');
  const [payMethod, setPayMethod] = useState('cash');
  const [loading, setLoading] = useState(false);

  const fetchBills = () => api.get('/hospital/bills').then(r => setBills(r.data || []));
  useEffect(() => {
    fetchBills();
    api.get('/hospital/patients').then(r => setPatients(r.data || []));
  }, []);

  const set = (k: string, v: string) => setForm(f => ({ ...f, [k]: v }));
  const addLine = () => setLines(l => [...l, emptyLine()]);
  const removeLine = (i: number) => setLines(l => l.filter((_, j) => j !== i));
  const updateLine = (i: number, k: keyof BillLine, v: string) => setLines(l => l.map((x, j) => j === i ? { ...x, [k]: v } : x));

  const subtotal = lines.reduce((s, l) => s + (parseFloat(l.qty) || 0) * (parseFloat(l.unit_price) || 0), 0);
  const total = subtotal - (parseFloat(form.discount) || 0) + (parseFloat(form.tax) || 0);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const items = lines.map(l => ({ description: l.description, category: l.category, qty: parseFloat(l.qty) || 1, unit_price: parseFloat(l.unit_price) || 0 }));
      await api.post('/hospital/bills', { ...form, discount: parseFloat(form.discount) || 0, tax: parseFloat(form.tax) || 0, items });
      toast.success('Bill created');
      setShowModal(false);
      setLines([emptyLine()]);
      setForm({ patient_id: '', notes: '', discount: '0', tax: '0' });
      fetchBills();
    } catch { toast.error('Failed'); } finally { setLoading(false); }
  };

  const handlePay = async () => {
    if (!activeBill) return;
    try {
      await api.put(`/hospital/bills/${activeBill.id}/pay`, { amount: parseFloat(payAmount) || 0, payment_method: payMethod });
      toast.success('Payment recorded');
      setShowPayModal(false);
      setPayAmount('');
      fetchBills();
    } catch { toast.error('Failed'); }
  };

  const openPrint = async (bill: any) => {
    const res = await api.get(`/hospital/bills/${bill.id}/print`);
    setActiveBill(res.data);
    setShowPrintModal(true);
  };

  const statusColor: Record<string, string> = {
    pending: 'bg-yellow-500/20 text-yellow-300',
    partial: 'bg-blue-500/20 text-blue-300',
    paid: 'bg-green-500/20 text-green-300',
  };

  return (
    <div className="p-6 space-y-6">
      <PageHeader title="Billing" actions={<Button onClick={() => setShowModal(true)}><Plus size={15} className="mr-1" /> New Bill</Button>} />

      <div className="bg-white border border-gray-200 rounded-xl overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-gray-200 text-gray-400 text-xs uppercase">
              <th className="px-4 py-3 text-left">Bill #</th>
              <th className="px-4 py-3 text-left">Patient</th>
              <th className="px-4 py-3 text-left">Date</th>
              <th className="px-4 py-3 text-right">Total</th>
              <th className="px-4 py-3 text-right">Paid</th>
              <th className="px-4 py-3 text-right">Balance</th>
              <th className="px-4 py-3 text-left">Status</th>
              <th className="px-4 py-3 text-left">Actions</th>
            </tr>
          </thead>
          <tbody>
            {bills.length === 0 ? (
              <tr><td colSpan={8} className="px-4 py-8 text-center text-gray-500">No bills yet</td></tr>
            ) : bills.map((b: any) => (
              <tr key={b.id} className="border-b border-gray-200 hover:bg-gray-50">
                <td className="px-4 py-3 font-mono text-gray-700">{b.bill_number}</td>
                <td className="px-4 py-3 text-[#101828]">{b.patient_name}</td>
                <td className="px-4 py-3 text-gray-400">{b.bill_date}</td>
                <td className="px-4 py-3 text-right text-gray-700">PKR {b.total?.toLocaleString()}</td>
                <td className="px-4 py-3 text-right text-green-400">PKR {b.paid_amount?.toLocaleString()}</td>
                <td className="px-4 py-3 text-right text-red-400">PKR {b.balance?.toLocaleString()}</td>
                <td className="px-4 py-3">
                  <span className={`px-2 py-1 rounded-full text-xs font-medium ${statusColor[b.status] || 'bg-gray-100 text-gray-300'}`}>{b.status}</span>
                </td>
                <td className="px-4 py-3">
                  <div className="flex gap-3 text-xs">
                    {b.status !== 'paid' && (
                      <button onClick={() => { setActiveBill(b); setPayAmount(String(b.balance)); setShowPayModal(true); }} className="text-green-400 hover:underline">Pay</button>
                    )}
                    <button onClick={() => openPrint(b)} className="text-gray-400 hover:underline flex items-center gap-1"><Printer size={11} />Print</button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* New Bill Modal */}
      <Modal open={showModal} onClose={() => setShowModal(false)} title="New Bill">
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm text-gray-400 mb-1">Patient *</label>
            <select required value={form.patient_id} onChange={e => set('patient_id', e.target.value)} className="w-full px-3 py-2 bg-white border border-gray-200 rounded-lg text-[#101828] text-sm focus:outline-none focus:border-blue-500">
              <option value="">Select patient...</option>
              {patients.map((p: any) => <option key={p.id} value={p.id}>{p.name} ({p.patient_number})</option>)}
            </select>
          </div>
          <div>
            <div className="flex justify-between mb-2">
              <label className="text-sm text-gray-400">Line Items</label>
              <button type="button" onClick={addLine} className="text-xs text-blue-400 hover:underline">+ Add</button>
            </div>
            <div className="space-y-2">
              {lines.map((l, i) => (
                <div key={i} className="grid grid-cols-6 gap-2 items-center">
                  <div className="col-span-2">
                    <input placeholder="Description" value={l.description} onChange={e => updateLine(i, 'description', e.target.value)} className="w-full px-2 py-1.5 bg-white border border-gray-200 rounded text-[#101828] text-xs focus:outline-none focus:border-blue-500" />
                  </div>
                  <select value={l.category} onChange={e => updateLine(i, 'category', e.target.value)} className="px-2 py-1.5 bg-white border border-gray-200 rounded text-[#101828] text-xs focus:outline-none focus:border-blue-500">
                    <option value="consultation">Consultation</option>
                    <option value="lab">Lab</option>
                    <option value="medicine">Medicine</option>
                    <option value="room">Room</option>
                    <option value="procedure">Procedure</option>
                    <option value="other">Other</option>
                  </select>
                  <input type="number" placeholder="Qty" value={l.qty} onChange={e => updateLine(i, 'qty', e.target.value)} className="px-2 py-1.5 bg-white border border-gray-200 rounded text-[#101828] text-xs focus:outline-none focus:border-blue-500" />
                  <input type="number" placeholder="Price" value={l.unit_price} onChange={e => updateLine(i, 'unit_price', e.target.value)} className="px-2 py-1.5 bg-white border border-gray-200 rounded text-[#101828] text-xs focus:outline-none focus:border-blue-500" />
                  <button type="button" onClick={() => removeLine(i)} className="text-red-400 flex justify-center"><Trash2 size={14} /></button>
                </div>
              ))}
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm text-gray-400 mb-1">Discount (PKR)</label>
              <input type="number" value={form.discount} onChange={e => set('discount', e.target.value)} className="w-full px-3 py-2 bg-white border border-gray-200 rounded-lg text-[#101828] text-sm focus:outline-none focus:border-blue-500" />
            </div>
            <div>
              <label className="block text-sm text-gray-400 mb-1">Tax (PKR)</label>
              <input type="number" value={form.tax} onChange={e => set('tax', e.target.value)} className="w-full px-3 py-2 bg-white border border-gray-200 rounded-lg text-[#101828] text-sm focus:outline-none focus:border-blue-500" />
            </div>
          </div>
          <div className="bg-white rounded-lg p-3 text-sm">
            <div className="flex justify-between text-gray-400"><span>Subtotal</span><span>PKR {subtotal.toLocaleString()}</span></div>
            <div className="flex justify-between text-[#101828] font-semibold mt-1"><span>Total</span><span>PKR {total.toLocaleString()}</span></div>
          </div>
          <div className="flex justify-end gap-3 pt-2">
            <Button type="button" variant="ghost" onClick={() => setShowModal(false)}>Cancel</Button>
            <Button type="submit" disabled={loading}>{loading ? 'Saving...' : 'Create Bill'}</Button>
          </div>
        </form>
      </Modal>

      {/* Pay Modal */}
      <Modal open={showPayModal} onClose={() => setShowPayModal(false)} title="Record Payment">
        <div className="space-y-4">
          <div className="bg-white rounded-lg p-3 text-sm">
            <div className="flex justify-between"><span className="text-gray-400">Bill</span><span className="text-[#101828]">{activeBill?.bill_number}</span></div>
            <div className="flex justify-between"><span className="text-gray-400">Balance</span><span className="text-red-400">PKR {activeBill?.balance?.toLocaleString()}</span></div>
          </div>
          <div>
            <label className="block text-sm text-gray-400 mb-1">Amount (PKR)</label>
            <input type="number" value={payAmount} onChange={e => setPayAmount(e.target.value)} className="w-full px-3 py-2 bg-white border border-gray-200 rounded-lg text-[#101828] text-sm focus:outline-none focus:border-blue-500" />
          </div>
          <div>
            <label className="block text-sm text-gray-400 mb-1">Payment Method</label>
            <select value={payMethod} onChange={e => setPayMethod(e.target.value)} className="w-full px-3 py-2 bg-white border border-gray-200 rounded-lg text-[#101828] text-sm focus:outline-none focus:border-blue-500">
              <option value="cash">Cash</option>
              <option value="card">Card</option>
              <option value="bank_transfer">Bank Transfer</option>
              <option value="insurance">Insurance</option>
            </select>
          </div>
          <div className="flex justify-end gap-3">
            <Button variant="ghost" onClick={() => setShowPayModal(false)}>Cancel</Button>
            <Button onClick={handlePay}>Record Payment</Button>
          </div>
        </div>
      </Modal>

      {/* Print Modal */}
      <Modal open={showPrintModal} onClose={() => setShowPrintModal(false)} title="Bill Preview">
        {activeBill && (
          <div className="space-y-4">
            <div className="text-center border-b border-gray-200 pb-3">
              <div className="text-lg font-bold text-[#101828]">HOSPITAL BILL</div>
              <div className="text-gray-400 text-sm">{activeBill.bill_number}</div>
            </div>
            <div className="grid grid-cols-2 text-sm gap-2">
              <div><span className="text-gray-400">Patient:</span> <span className="text-[#101828]">{activeBill.patient_name}</span></div>
              <div><span className="text-gray-400">Date:</span> <span className="text-[#101828]">{activeBill.bill_date}</span></div>
            </div>
            <table className="w-full text-xs">
              <thead><tr className="border-b border-gray-200 text-gray-400"><th className="py-1 text-left">Description</th><th className="py-1 text-right">Qty</th><th className="py-1 text-right">Price</th><th className="py-1 text-right">Total</th></tr></thead>
              <tbody>
                {activeBill.items?.map((i: any, idx: number) => (
                  <tr key={idx} className="border-b border-gray-200"><td className="py-1 text-gray-700">{i.description}</td><td className="py-1 text-right text-gray-400">{i.qty}</td><td className="py-1 text-right text-gray-400">{i.unit_price?.toLocaleString()}</td><td className="py-1 text-right text-[#101828]">{i.total?.toLocaleString()}</td></tr>
                ))}
              </tbody>
            </table>
            <div className="text-sm space-y-1 border-t border-gray-200 pt-2">
              <div className="flex justify-between"><span className="text-gray-400">Subtotal</span><span className="text-gray-700">PKR {activeBill.subtotal?.toLocaleString()}</span></div>
              {activeBill.discount > 0 && <div className="flex justify-between"><span className="text-gray-400">Discount</span><span className="text-red-400">- PKR {activeBill.discount?.toLocaleString()}</span></div>}
              {activeBill.tax > 0 && <div className="flex justify-between"><span className="text-gray-400">Tax</span><span className="text-gray-700">PKR {activeBill.tax?.toLocaleString()}</span></div>}
              <div className="flex justify-between font-bold"><span className="text-[#101828]">TOTAL</span><span className="text-[#101828]">PKR {activeBill.total?.toLocaleString()}</span></div>
              <div className="flex justify-between"><span className="text-gray-400">Paid</span><span className="text-green-400">PKR {activeBill.paid_amount?.toLocaleString()}</span></div>
              <div className="flex justify-between font-semibold"><span className="text-gray-400">Balance</span><span className="text-red-400">PKR {activeBill.balance?.toLocaleString()}</span></div>
            </div>
            <div className="flex justify-end">
              <Button onClick={() => window.print()}>Print</Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}

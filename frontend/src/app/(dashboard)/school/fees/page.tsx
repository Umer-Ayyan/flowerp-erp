'use client';

import { useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { PageHeader } from '@/components/ui/PageHeader';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { Plus, AlertTriangle } from 'lucide-react';
import toast from 'react-hot-toast';

const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

const currentYear = new Date().getFullYear();
const MONTH_OPTIONS = MONTHS.flatMap(m => [`${m} ${currentYear}`, `${m} ${currentYear - 1}`]);

const emptyForm = {
  student_id: '', month: '', amount: '', paid_amount: '', discount: '0', payment_method: 'cash',
};

const statusColor: Record<string, string> = {
  paid: 'bg-green-500/20 text-green-300',
  partial: 'bg-yellow-500/20 text-yellow-300',
  unpaid: 'bg-red-500/20 text-red-300',
};

export default function FeesPage() {
  const [fees, setFees] = useState<any[]>([]);
  const [defaulters, setDefaulters] = useState<any[]>([]);
  const [students, setStudents] = useState<any[]>([]);
  const [showModal, setShowModal] = useState(false);
  const [tab, setTab] = useState<'all' | 'defaulters'>('all');
  const [form, setForm] = useState({ ...emptyForm });
  const [loading, setLoading] = useState(false);

  const fetchFees = () => {
    api.get('/school/fees').then(r => setFees(r.data || []));
    api.get('/school/fees/defaulters').then(r => setDefaulters(r.data || []));
  };

  useEffect(() => {
    fetchFees();
    api.get('/school/students').then(r => setStudents(r.data || []));
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      await api.post('/school/fees', {
        ...form,
        amount: parseFloat(form.amount) || 0,
        paid_amount: parseFloat(form.paid_amount) || parseFloat(form.amount) || 0,
        discount: parseFloat(form.discount) || 0,
      });
      toast.success('Fee collected');
      setShowModal(false);
      setForm({ ...emptyForm });
      fetchFees();
    } catch {
      toast.error('Failed to collect fee');
    } finally {
      setLoading(false);
    }
  };

  const set = (k: string, v: string) => setForm(f => ({ ...f, [k]: v }));
  const list = tab === 'all' ? fees : defaulters;

  return (
    <div className="p-6 space-y-6">
      <PageHeader
        title="Fee Collection"
        actions={
          <Button onClick={() => setShowModal(true)}>
            <Plus size={15} className="mr-1" /> Collect Fee
          </Button>
        }
      />

      <div className="flex gap-2">
        <button
          onClick={() => setTab('all')}
          className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${tab === 'all' ? 'bg-blue-600 text-white' : 'bg-gray-800 text-gray-400 hover:text-white'}`}
        >
          All Fees
        </button>
        <button
          onClick={() => setTab('defaulters')}
          className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors flex items-center gap-1 ${tab === 'defaulters' ? 'bg-red-600 text-white' : 'bg-gray-800 text-gray-400 hover:text-white'}`}
        >
          <AlertTriangle size={13} /> Defaulters ({defaulters.length})
        </button>
      </div>

      <div className="bg-gray-900/50 border border-white/10 rounded-xl overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-white/10 text-gray-400 text-xs uppercase">
              <th className="px-4 py-3 text-left">Receipt #</th>
              <th className="px-4 py-3 text-left">Student</th>
              <th className="px-4 py-3 text-left">Month</th>
              <th className="px-4 py-3 text-left">Amount</th>
              <th className="px-4 py-3 text-left">Paid</th>
              <th className="px-4 py-3 text-left">Balance</th>
              <th className="px-4 py-3 text-left">Method</th>
              <th className="px-4 py-3 text-left">Status</th>
            </tr>
          </thead>
          <tbody>
            {list.length === 0 ? (
              <tr><td colSpan={8} className="px-4 py-8 text-center text-gray-500">
                {tab === 'defaulters' ? 'No defaulters — all fees are paid!' : 'No fee records yet'}
              </td></tr>
            ) : (
              list.map((f: any) => (
                <tr key={f.id} className="border-b border-white/5 hover:bg-white/5">
                  <td className="px-4 py-3 font-mono text-gray-300">{f.receipt_number}</td>
                  <td className="px-4 py-3 text-white">{f.student_name}</td>
                  <td className="px-4 py-3 text-gray-400">{f.month}</td>
                  <td className="px-4 py-3 text-gray-300">PKR {f.amount?.toLocaleString()}</td>
                  <td className="px-4 py-3 text-green-400">PKR {f.paid_amount?.toLocaleString()}</td>
                  <td className="px-4 py-3 text-red-400">{f.balance > 0 ? `PKR ${f.balance?.toLocaleString()}` : '—'}</td>
                  <td className="px-4 py-3 text-gray-400 capitalize">{f.payment_method || '—'}</td>
                  <td className="px-4 py-3">
                    <span className={`px-2 py-1 rounded-full text-xs font-medium ${statusColor[f.status] || 'bg-gray-700 text-gray-300'}`}>
                      {f.status}
                    </span>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <Modal open={showModal} onClose={() => setShowModal(false)} title="Collect Fee">
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm text-gray-400 mb-1">Student *</label>
            <select required value={form.student_id} onChange={e => set('student_id', e.target.value)}
              className="w-full px-3 py-2 bg-gray-800 border border-white/10 rounded-lg text-white text-sm focus:outline-none focus:border-blue-500">
              <option value="">Select student...</option>
              {students.map((s: any) => <option key={s.id} value={s.id}>{s.name} — {s.class_name} {s.section} ({s.student_number})</option>)}
            </select>
          </div>
          <div>
            <label className="block text-sm text-gray-400 mb-1">Month *</label>
            <select required value={form.month} onChange={e => set('month', e.target.value)}
              className="w-full px-3 py-2 bg-gray-800 border border-white/10 rounded-lg text-white text-sm focus:outline-none focus:border-blue-500">
              <option value="">Select month...</option>
              {MONTH_OPTIONS.map(m => <option key={m} value={m}>{m}</option>)}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm text-gray-400 mb-1">Fee Amount *</label>
              <input required type="number" value={form.amount} onChange={e => set('amount', e.target.value)}
                className="w-full px-3 py-2 bg-gray-800 border border-white/10 rounded-lg text-white text-sm focus:outline-none focus:border-blue-500" />
            </div>
            <div>
              <label className="block text-sm text-gray-400 mb-1">Paid Amount</label>
              <input type="number" value={form.paid_amount} onChange={e => set('paid_amount', e.target.value)}
                placeholder="Same as fee"
                className="w-full px-3 py-2 bg-gray-800 border border-white/10 rounded-lg text-white text-sm focus:outline-none focus:border-blue-500" />
            </div>
            <div>
              <label className="block text-sm text-gray-400 mb-1">Discount</label>
              <input type="number" value={form.discount} onChange={e => set('discount', e.target.value)}
                className="w-full px-3 py-2 bg-gray-800 border border-white/10 rounded-lg text-white text-sm focus:outline-none focus:border-blue-500" />
            </div>
            <div>
              <label className="block text-sm text-gray-400 mb-1">Payment Method</label>
              <select value={form.payment_method} onChange={e => set('payment_method', e.target.value)}
                className="w-full px-3 py-2 bg-gray-800 border border-white/10 rounded-lg text-white text-sm focus:outline-none focus:border-blue-500">
                <option value="cash">Cash</option>
                <option value="bank_transfer">Bank Transfer</option>
                <option value="cheque">Cheque</option>
                <option value="online">Online</option>
              </select>
            </div>
          </div>
          <div className="flex justify-end gap-3 pt-2">
            <Button type="button" variant="ghost" onClick={() => setShowModal(false)}>Cancel</Button>
            <Button type="submit" disabled={loading}>{loading ? 'Saving...' : 'Collect Fee'}</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

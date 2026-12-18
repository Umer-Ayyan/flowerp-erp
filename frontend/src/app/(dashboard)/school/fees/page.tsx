'use client';

import { useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { PageHeader } from '@/components/ui/PageHeader';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { Plus, AlertTriangle, Printer, FileText } from 'lucide-react';
import toast from 'react-hot-toast';

const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

const currentYear = new Date().getFullYear();
const MONTH_OPTIONS = MONTHS.flatMap(m => [`${m} ${currentYear}`, `${m} ${currentYear - 1}`]);

const emptyForm = {
  student_id: '', month: '', amount: '', paid_amount: '', discount: '0',
  payment_method: 'cash', fee_type: 'tuition', due_date: '',
};

const emptyVchForm = {
  class_id: '', month: '', amount: '', due_date: '', fee_type: 'tuition',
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
  const [classes, setClasses] = useState<any[]>([]);
  const [showModal, setShowModal] = useState(false);
  const [showVchModal, setShowVchModal] = useState(false);
  const [tab, setTab] = useState<'all' | 'defaulters'>('all');
  const [form, setForm] = useState({ ...emptyForm });
  const [vchForm, setVchForm] = useState({ ...emptyVchForm });
  const [loading, setLoading] = useState(false);

  const fetchFees = () => {
    api.get('/school/fees').then(r => setFees(r.data || []));
    api.get('/school/fees/defaulters').then(r => setDefaulters(r.data || []));
  };

  useEffect(() => {
    fetchFees();
    api.get('/school/students').then(r => setStudents(r.data || []));
    api.get('/school/classes').then(r => setClasses(r.data || []));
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

  const handleGenerateVouchers = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await api.post('/school/fees/generate-vouchers', {
        ...vchForm,
        amount: parseFloat(vchForm.amount) || 0,
      });
      toast.success(`Generated ${res.data.generated} vouchers`);
      setShowVchModal(false);
      setVchForm({ ...emptyVchForm });
      fetchFees();
    } catch {
      toast.error('Failed to generate vouchers');
    } finally {
      setLoading(false);
    }
  };

  const printVoucher = async (feeId: string) => {
    try {
      const res = await api.get(`/school/fees/${feeId}/voucher`);
      const v = res.data;
      const win = window.open('', '_blank');
      if (!win) return;
      win.document.write(`
        <html><head><title>Fee Voucher</title>
        <style>
          body { font-family: Arial, sans-serif; max-width: 400px; margin: 20px auto; }
          .header { text-align: center; border-bottom: 2px solid #333; padding-bottom: 10px; margin-bottom: 15px; }
          .header h2 { margin: 0; font-size: 18px; }
          .header p { margin: 4px 0; color: #555; font-size: 13px; }
          .row { display: flex; justify-content: space-between; margin: 8px 0; font-size: 14px; }
          .label { color: #555; }
          .value { font-weight: bold; }
          .amount-box { background: #f5f5f5; border: 2px solid #333; padding: 12px; text-align: center; margin: 15px 0; border-radius: 4px; }
          .amount-box .amount { font-size: 24px; font-weight: bold; }
          .voucher-no { font-family: monospace; font-size: 13px; color: #333; }
          .qr-placeholder { width: 80px; height: 80px; border: 2px dashed #aaa; display: flex; align-items: center; justify-content: center; color: #aaa; font-size: 10px; margin: 10px auto; }
          .footer { text-align: center; margin-top: 20px; font-size: 12px; color: #888; border-top: 1px solid #ddd; padding-top: 10px; }
          @media print { button { display: none; } }
        </style></head>
        <body>
          <div class="header">
            <h2>Fee Voucher</h2>
            <p class="voucher-no">Voucher #: ${v.voucher_number || v.receipt_number}</p>
          </div>
          <div class="row"><span class="label">Student Name:</span><span class="value">${v.student_name}</span></div>
          <div class="row"><span class="label">Father Name:</span><span class="value">${v.father_name || '—'}</span></div>
          <div class="row"><span class="label">Class / Section:</span><span class="value">${v.student_class || '—'} ${v.student_section || ''}</span></div>
          <div class="row"><span class="label">Roll Number:</span><span class="value">${v.student_roll_number || '—'}</span></div>
          <div class="row"><span class="label">Month:</span><span class="value">${v.month}</span></div>
          <div class="row"><span class="label">Fee Type:</span><span class="value" style="text-transform:capitalize">${v.fee_type || 'tuition'}</span></div>
          <div class="row"><span class="label">Due Date:</span><span class="value">${v.due_date || '—'}</span></div>
          <div class="amount-box">
            <div style="color:#555;font-size:12px">Amount Due</div>
            <div class="amount">PKR ${v.amount?.toLocaleString()}</div>
          </div>
          <div class="qr-placeholder">QR Code</div>
          <div class="footer">
            Please pay before due date. Keep this voucher as proof of payment.
          </div>
          <br/><button onclick="window.print()">Print Voucher</button>
        </body></html>
      `);
      win.document.close();
    } catch {
      toast.error('Failed to load voucher');
    }
  };

  const set = (k: string, v: string) => setForm(f => ({ ...f, [k]: v }));
  const setVch = (k: string, v: string) => setVchForm(f => ({ ...f, [k]: v }));
  const list = tab === 'all' ? fees : defaulters;

  return (
    <div className="p-6 space-y-6">
      <PageHeader
        title="Fee Collection"
        actions={
          <div className="flex gap-2">
            <Button variant="secondary" onClick={() => setShowVchModal(true)}>
              <FileText size={15} className="mr-1" /> Generate Vouchers
            </Button>
            <Button onClick={() => setShowModal(true)}>
              <Plus size={15} className="mr-1" /> Collect Fee
            </Button>
          </div>
        }
      />

      <div className="flex gap-2">
        <button
          onClick={() => setTab('all')}
          className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${tab === 'all' ? 'bg-blue-600 text-white' : 'bg-white text-gray-400 hover:text-[#101828]'}`}
        >
          All Fees
        </button>
        <button
          onClick={() => setTab('defaulters')}
          className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors flex items-center gap-1 ${tab === 'defaulters' ? 'bg-red-600 text-white' : 'bg-white text-gray-400 hover:text-[#101828]'}`}
        >
          <AlertTriangle size={13} /> Defaulters ({defaulters.length})
        </button>
      </div>

      <div className="bg-white border border-gray-200 rounded-xl overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-gray-200 text-gray-400 text-xs uppercase">
              <th className="px-4 py-3 text-left">Voucher #</th>
              <th className="px-4 py-3 text-left">Receipt #</th>
              <th className="px-4 py-3 text-left">Student</th>
              <th className="px-4 py-3 text-left">Month</th>
              <th className="px-4 py-3 text-left">Fee Type</th>
              <th className="px-4 py-3 text-left">Amount</th>
              <th className="px-4 py-3 text-left">Paid</th>
              <th className="px-4 py-3 text-left">Balance</th>
              <th className="px-4 py-3 text-left">Due Date</th>
              <th className="px-4 py-3 text-left">Status</th>
              <th className="px-4 py-3 text-left">Actions</th>
            </tr>
          </thead>
          <tbody>
            {list.length === 0 ? (
              <tr><td colSpan={11} className="px-4 py-8 text-center text-gray-500">
                {tab === 'defaulters' ? 'No defaulters — all fees are paid!' : 'No fee records yet'}
              </td></tr>
            ) : (
              list.map((f: any) => (
                <tr key={f.id} className="border-b border-gray-200 hover:bg-gray-50">
                  <td className="px-4 py-3 font-mono text-gray-400 text-xs">{f.voucher_number || '—'}</td>
                  <td className="px-4 py-3 font-mono text-gray-700">{f.receipt_number}</td>
                  <td className="px-4 py-3 text-[#101828]">{f.student_name}</td>
                  <td className="px-4 py-3 text-gray-400">{f.month}</td>
                  <td className="px-4 py-3 text-gray-400 capitalize">{f.fee_type || 'tuition'}</td>
                  <td className="px-4 py-3 text-gray-700">PKR {f.amount?.toLocaleString()}</td>
                  <td className="px-4 py-3 text-green-400">PKR {f.paid_amount?.toLocaleString()}</td>
                  <td className="px-4 py-3 text-red-400">{f.balance > 0 ? `PKR ${f.balance?.toLocaleString()}` : '—'}</td>
                  <td className="px-4 py-3 text-gray-400">{f.due_date || '—'}</td>
                  <td className="px-4 py-3">
                    <span className={`px-2 py-1 rounded-full text-xs font-medium ${statusColor[f.status] || 'bg-gray-100 text-gray-300'}`}>
                      {f.status}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <button onClick={() => printVoucher(f.id)}
                      className="p-1.5 rounded-lg hover:bg-gray-100 text-gray-400 hover:text-[#101828]" title="Print Voucher">
                      <Printer size={14} />
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Collect Fee Modal */}
      <Modal open={showModal} onClose={() => setShowModal(false)} title="Collect Fee">
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm text-gray-400 mb-1">Student *</label>
            <select required value={form.student_id} onChange={e => set('student_id', e.target.value)}
              className="w-full px-3 py-2 bg-white border border-gray-200 rounded-lg text-[#101828] text-sm focus:outline-none focus:border-blue-500">
              <option value="">Select student...</option>
              {students.map((s: any) => <option key={s.id} value={s.id}>{s.name} — {s.class_name} {s.section} ({s.student_number})</option>)}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm text-gray-400 mb-1">Month *</label>
              <select required value={form.month} onChange={e => set('month', e.target.value)}
                className="w-full px-3 py-2 bg-white border border-gray-200 rounded-lg text-[#101828] text-sm focus:outline-none focus:border-blue-500">
                <option value="">Select month...</option>
                {MONTH_OPTIONS.map(m => <option key={m} value={m}>{m}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-sm text-gray-400 mb-1">Fee Type</label>
              <select value={form.fee_type} onChange={e => set('fee_type', e.target.value)}
                className="w-full px-3 py-2 bg-white border border-gray-200 rounded-lg text-[#101828] text-sm focus:outline-none focus:border-blue-500">
                <option value="tuition">Tuition</option>
                <option value="transport">Transport</option>
                <option value="exam">Exam</option>
                <option value="other">Other</option>
              </select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm text-gray-400 mb-1">Fee Amount *</label>
              <input required type="number" value={form.amount} onChange={e => set('amount', e.target.value)}
                className="w-full px-3 py-2 bg-white border border-gray-200 rounded-lg text-[#101828] text-sm focus:outline-none focus:border-blue-500" />
            </div>
            <div>
              <label className="block text-sm text-gray-400 mb-1">Paid Amount</label>
              <input type="number" value={form.paid_amount} onChange={e => set('paid_amount', e.target.value)}
                placeholder="Same as fee"
                className="w-full px-3 py-2 bg-white border border-gray-200 rounded-lg text-[#101828] text-sm focus:outline-none focus:border-blue-500" />
            </div>
            <div>
              <label className="block text-sm text-gray-400 mb-1">Discount</label>
              <input type="number" value={form.discount} onChange={e => set('discount', e.target.value)}
                className="w-full px-3 py-2 bg-white border border-gray-200 rounded-lg text-[#101828] text-sm focus:outline-none focus:border-blue-500" />
            </div>
            <div>
              <label className="block text-sm text-gray-400 mb-1">Due Date</label>
              <input type="date" value={form.due_date} onChange={e => set('due_date', e.target.value)}
                className="w-full px-3 py-2 bg-white border border-gray-200 rounded-lg text-[#101828] text-sm focus:outline-none focus:border-blue-500" />
            </div>
            <div>
              <label className="block text-sm text-gray-400 mb-1">Payment Method</label>
              <select value={form.payment_method} onChange={e => set('payment_method', e.target.value)}
                className="w-full px-3 py-2 bg-white border border-gray-200 rounded-lg text-[#101828] text-sm focus:outline-none focus:border-blue-500">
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

      {/* Generate Vouchers Modal */}
      <Modal open={showVchModal} onClose={() => setShowVchModal(false)} title="Generate Fee Vouchers">
        <form onSubmit={handleGenerateVouchers} className="space-y-4">
          <p className="text-sm text-gray-400">Creates fee vouchers for all active students in the selected class.</p>
          <div>
            <label className="block text-sm text-gray-400 mb-1">Class</label>
            <select value={vchForm.class_id} onChange={e => setVch('class_id', e.target.value)}
              className="w-full px-3 py-2 bg-white border border-gray-200 rounded-lg text-[#101828] text-sm focus:outline-none focus:border-blue-500">
              <option value="">All Classes</option>
              {classes.map((c: any) => <option key={c.id} value={c.id}>{c.name} {c.section || ''}</option>)}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm text-gray-400 mb-1">Month *</label>
              <select required value={vchForm.month} onChange={e => setVch('month', e.target.value)}
                className="w-full px-3 py-2 bg-white border border-gray-200 rounded-lg text-[#101828] text-sm focus:outline-none focus:border-blue-500">
                <option value="">Select month...</option>
                {MONTH_OPTIONS.map(m => <option key={m} value={m}>{m}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-sm text-gray-400 mb-1">Fee Type</label>
              <select value={vchForm.fee_type} onChange={e => setVch('fee_type', e.target.value)}
                className="w-full px-3 py-2 bg-white border border-gray-200 rounded-lg text-[#101828] text-sm focus:outline-none focus:border-blue-500">
                <option value="tuition">Tuition</option>
                <option value="transport">Transport</option>
                <option value="exam">Exam</option>
                <option value="other">Other</option>
              </select>
            </div>
            <div>
              <label className="block text-sm text-gray-400 mb-1">Amount *</label>
              <input required type="number" value={vchForm.amount} onChange={e => setVch('amount', e.target.value)}
                className="w-full px-3 py-2 bg-white border border-gray-200 rounded-lg text-[#101828] text-sm focus:outline-none focus:border-blue-500" />
            </div>
            <div>
              <label className="block text-sm text-gray-400 mb-1">Due Date</label>
              <input type="date" value={vchForm.due_date} onChange={e => setVch('due_date', e.target.value)}
                className="w-full px-3 py-2 bg-white border border-gray-200 rounded-lg text-[#101828] text-sm focus:outline-none focus:border-blue-500" />
            </div>
          </div>
          <div className="flex justify-end gap-3 pt-2">
            <Button type="button" variant="ghost" onClick={() => setShowVchModal(false)}>Cancel</Button>
            <Button type="submit" disabled={loading}>{loading ? 'Generating...' : 'Generate Vouchers'}</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

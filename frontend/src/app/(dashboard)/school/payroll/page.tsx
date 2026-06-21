'use client';

import { useEffect, useState, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import { api } from '@/lib/api';
import { PageHeader } from '@/components/ui/PageHeader';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { Plus, CheckCircle } from 'lucide-react';
import toast from 'react-hot-toast';

const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];
const currentYear = new Date().getFullYear();
const MONTH_OPTIONS = MONTHS.flatMap(m => [`${m} ${currentYear}`, `${m} ${currentYear - 1}`]);

const statusColor: Record<string, string> = {
  paid: 'bg-green-500/20 text-green-300',
  pending: 'bg-yellow-500/20 text-yellow-300',
};

function PayrollContent() {
  const searchParams = useSearchParams();
  const filterTeacherId = searchParams.get('teacher_id');

  const [records, setRecords] = useState<any[]>([]);
  const [teachers, setTeachers] = useState<any[]>([]);
  const [selectedMonth, setSelectedMonth] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [genModal, setGenModal] = useState(false);
  const [form, setForm] = useState({ teacher_id: filterTeacherId || '', month: '', basic_salary: '', allowances: '0', deductions: '0', notes: '' });
  const [genMonth, setGenMonth] = useState('');
  const [loading, setLoading] = useState(false);

  const fetchRecords = (month?: string) => {
    const params = new URLSearchParams();
    if (month) params.set('month', month);
    if (filterTeacherId) params.set('teacher_id', filterTeacherId);
    api.get(`/school/payroll?${params}`).then(r => setRecords(r.data || []));
  };

  useEffect(() => {
    fetchRecords(selectedMonth);
    api.get('/school/teachers').then(r => setTeachers(r.data || []));
  }, [selectedMonth]);

  const totalPaid = records.filter(r => r.status === 'paid').reduce((a, r) => a + r.net_salary, 0);
  const totalPending = records.filter(r => r.status === 'pending').reduce((a, r) => a + r.net_salary, 0);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const payload = {
        ...form,
        basic_salary: parseFloat(form.basic_salary) || undefined,
        allowances: parseFloat(form.allowances) || 0,
        deductions: parseFloat(form.deductions) || 0,
      };
      await api.post('/school/payroll', payload);
      toast.success('Payroll entry created');
      setShowModal(false);
      setForm({ teacher_id: filterTeacherId || '', month: '', basic_salary: '', allowances: '0', deductions: '0', notes: '' });
      fetchRecords(selectedMonth);
    } catch {
      toast.error('Failed to create payroll');
    } finally {
      setLoading(false);
    }
  };

  const handleGenerateAll = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      await Promise.all(teachers.filter(t => t.status === 'active').map(t =>
        api.post('/school/payroll', { teacher_id: t.id, month: genMonth })
      ));
      toast.success(`Payroll generated for ${teachers.filter(t => t.status === 'active').length} teachers`);
      setGenModal(false);
      fetchRecords(selectedMonth);
    } catch {
      toast.error('Failed to generate payroll');
    } finally {
      setLoading(false);
    }
  };

  const markPaid = async (id: string) => {
    try {
      await api.put(`/school/payroll/${id}/pay`, {});
      toast.success('Marked as paid');
      fetchRecords(selectedMonth);
    } catch {
      toast.error('Failed to update');
    }
  };

  const set = (k: string, v: string) => setForm(f => ({ ...f, [k]: v }));

  return (
    <div className="p-6 space-y-6">
      <PageHeader
        title="Teacher Payroll"
        actions={
          <div className="flex gap-2">
            <Button variant="secondary" onClick={() => setGenModal(true)}>
              Generate Payroll
            </Button>
            <Button onClick={() => setShowModal(true)}>
              <Plus size={15} className="mr-1" /> Add Entry
            </Button>
          </div>
        }
      />

      {/* Summary Cards */}
      <div className="grid grid-cols-3 gap-4">
        <div className="bg-gray-900/50 border border-white/10 rounded-xl p-4">
          <div className="text-xs text-gray-400 uppercase mb-1">Total Teachers</div>
          <div className="text-2xl font-bold text-white">{teachers.filter(t => t.status === 'active').length}</div>
        </div>
        <div className="bg-gray-900/50 border border-white/10 rounded-xl p-4">
          <div className="text-xs text-green-400 uppercase mb-1">Paid This Month</div>
          <div className="text-2xl font-bold text-green-400">PKR {totalPaid.toLocaleString()}</div>
        </div>
        <div className="bg-gray-900/50 border border-white/10 rounded-xl p-4">
          <div className="text-xs text-yellow-400 uppercase mb-1">Pending</div>
          <div className="text-2xl font-bold text-yellow-400">PKR {totalPending.toLocaleString()}</div>
        </div>
      </div>

      {/* Month Filter */}
      <div className="flex items-center gap-3">
        <label className="text-sm text-gray-400">Filter by Month:</label>
        <select value={selectedMonth} onChange={e => setSelectedMonth(e.target.value)}
          className="px-3 py-2 bg-gray-800 border border-white/10 rounded-lg text-white text-sm focus:outline-none">
          <option value="">All Months</option>
          {MONTH_OPTIONS.map(m => <option key={m} value={m}>{m}</option>)}
        </select>
      </div>

      <div className="bg-gray-900/50 border border-white/10 rounded-xl overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-white/10 text-gray-400 text-xs uppercase">
              <th className="px-4 py-3 text-left">Teacher</th>
              <th className="px-4 py-3 text-left">Month</th>
              <th className="px-4 py-3 text-left">Basic Salary</th>
              <th className="px-4 py-3 text-left">Allowances</th>
              <th className="px-4 py-3 text-left">Deductions</th>
              <th className="px-4 py-3 text-left">Net Salary</th>
              <th className="px-4 py-3 text-left">Status</th>
              <th className="px-4 py-3 text-left">Action</th>
            </tr>
          </thead>
          <tbody>
            {records.length === 0 ? (
              <tr><td colSpan={8} className="px-4 py-8 text-center text-gray-500">No payroll records</td></tr>
            ) : records.map((r: any) => (
              <tr key={r.id} className="border-b border-white/5 hover:bg-white/5">
                <td className="px-4 py-3 text-white font-medium">{r.teacher_name}</td>
                <td className="px-4 py-3 text-gray-300">{r.month}</td>
                <td className="px-4 py-3 text-gray-300">PKR {r.basic_salary?.toLocaleString()}</td>
                <td className="px-4 py-3 text-green-400">+PKR {r.allowances?.toLocaleString()}</td>
                <td className="px-4 py-3 text-red-400">-PKR {r.deductions?.toLocaleString()}</td>
                <td className="px-4 py-3 text-white font-semibold">PKR {r.net_salary?.toLocaleString()}</td>
                <td className="px-4 py-3">
                  <span className={`px-2 py-1 rounded-full text-xs font-medium ${statusColor[r.status] || 'bg-gray-700 text-gray-300'}`}>
                    {r.status}
                  </span>
                </td>
                <td className="px-4 py-3">
                  {r.status === 'pending' && (
                    <button onClick={() => markPaid(r.id)}
                      className="flex items-center gap-1 px-3 py-1 rounded-lg bg-green-600/20 text-green-400 hover:bg-green-600/40 text-xs font-medium">
                      <CheckCircle size={12} /> Mark Paid
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Add Payroll Modal */}
      <Modal open={showModal} onClose={() => setShowModal(false)} title="Add Payroll Entry">
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm text-gray-400 mb-1">Teacher *</label>
            <select required value={form.teacher_id} onChange={e => set('teacher_id', e.target.value)}
              className="w-full px-3 py-2 bg-gray-800 border border-white/10 rounded-lg text-white text-sm focus:outline-none focus:border-blue-500">
              <option value="">Select teacher...</option>
              {teachers.map((t: any) => <option key={t.id} value={t.id}>{t.name} ({t.teacher_number})</option>)}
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
          <div className="grid grid-cols-3 gap-4">
            <div>
              <label className="block text-sm text-gray-400 mb-1">Basic Salary</label>
              <input type="number" value={form.basic_salary} onChange={e => set('basic_salary', e.target.value)}
                placeholder="Auto from teacher"
                className="w-full px-3 py-2 bg-gray-800 border border-white/10 rounded-lg text-white text-sm focus:outline-none focus:border-blue-500" />
            </div>
            <div>
              <label className="block text-sm text-gray-400 mb-1">Allowances</label>
              <input type="number" value={form.allowances} onChange={e => set('allowances', e.target.value)}
                className="w-full px-3 py-2 bg-gray-800 border border-white/10 rounded-lg text-white text-sm focus:outline-none focus:border-blue-500" />
            </div>
            <div>
              <label className="block text-sm text-gray-400 mb-1">Deductions</label>
              <input type="number" value={form.deductions} onChange={e => set('deductions', e.target.value)}
                className="w-full px-3 py-2 bg-gray-800 border border-white/10 rounded-lg text-white text-sm focus:outline-none focus:border-blue-500" />
            </div>
          </div>
          <div>
            <label className="block text-sm text-gray-400 mb-1">Notes</label>
            <input value={form.notes} onChange={e => set('notes', e.target.value)}
              className="w-full px-3 py-2 bg-gray-800 border border-white/10 rounded-lg text-white text-sm focus:outline-none focus:border-blue-500" />
          </div>
          <div className="flex justify-end gap-3 pt-2">
            <Button type="button" variant="ghost" onClick={() => setShowModal(false)}>Cancel</Button>
            <Button type="submit" disabled={loading}>{loading ? 'Saving...' : 'Create Entry'}</Button>
          </div>
        </form>
      </Modal>

      {/* Generate All Payroll Modal */}
      <Modal open={genModal} onClose={() => setGenModal(false)} title="Generate Payroll for All Teachers">
        <form onSubmit={handleGenerateAll} className="space-y-4">
          <p className="text-sm text-gray-400">This will generate payroll entries for all active teachers using their default salary.</p>
          <div>
            <label className="block text-sm text-gray-400 mb-1">Month *</label>
            <select required value={genMonth} onChange={e => setGenMonth(e.target.value)}
              className="w-full px-3 py-2 bg-gray-800 border border-white/10 rounded-lg text-white text-sm focus:outline-none focus:border-blue-500">
              <option value="">Select month...</option>
              {MONTH_OPTIONS.map(m => <option key={m} value={m}>{m}</option>)}
            </select>
          </div>
          <div className="flex justify-end gap-3 pt-2">
            <Button type="button" variant="ghost" onClick={() => setGenModal(false)}>Cancel</Button>
            <Button type="submit" disabled={loading}>{loading ? 'Generating...' : `Generate for ${teachers.filter(t => t.status === 'active').length} Teachers`}</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

export default function PayrollPage() {
  return (
    <Suspense fallback={<div className="p-6 text-gray-400">Loading...</div>}>
      <PayrollContent />
    </Suspense>
  );
}

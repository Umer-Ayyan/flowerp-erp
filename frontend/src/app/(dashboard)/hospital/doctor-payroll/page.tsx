'use client';

import { useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { PageHeader } from '@/components/ui/PageHeader';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { Zap } from 'lucide-react';
import toast from 'react-hot-toast';

export default function DoctorPayrollPage() {
  const [payrolls, setPayrolls] = useState<any[]>([]);
  const [month, setMonth] = useState(() => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  });
  const [showGenModal, setShowGenModal] = useState(false);
  const [fixedSalary, setFixedSalary] = useState('0');
  const [loading, setLoading] = useState(false);

  const fetchPayroll = () => {
    api.get('/hospital/doctor-payroll', { params: { month } }).then(r => setPayrolls(r.data || []));
  };

  useEffect(() => { fetchPayroll(); }, [month]);

  const generate = async () => {
    setLoading(true);
    try {
      const res = await api.post('/hospital/doctor-payroll/generate', { month, fixed_salary: parseFloat(fixedSalary) || 0 });
      toast.success(`Generated for ${res.data.generated} doctors`);
      setShowGenModal(false);
      fetchPayroll();
    } catch { toast.error('Failed to generate'); } finally { setLoading(false); }
  };

  const markPaid = async (id: string) => {
    try {
      await api.put(`/hospital/doctor-payroll/${id}/pay`);
      toast.success('Marked as paid');
      fetchPayroll();
    } catch { toast.error('Failed'); }
  };

  const totalRevenue = payrolls.reduce((s, p) => s + p.consultation_revenue, 0);
  const totalPayable = payrolls.reduce((s, p) => s + p.total_amount, 0);
  const pendingCount = payrolls.filter(p => p.status === 'pending').length;

  return (
    <div className="p-6 space-y-6">
      <PageHeader
        title="Doctor Payroll"
        actions={
          <div className="flex gap-2">
            <input type="month" value={month} onChange={e => setMonth(e.target.value)} className="px-3 py-2 bg-white border border-gray-200 rounded-lg text-[#101828] text-sm focus:outline-none focus:border-blue-500" />
            <Button onClick={() => setShowGenModal(true)}><Zap size={15} className="mr-1" /> Generate</Button>
          </div>
        }
      />

      {/* Summary */}
      <div className="grid grid-cols-3 gap-4">
        <div className="bg-blue-900/30 border border-blue-500/20 rounded-xl p-4">
          <div className="text-sm text-gray-400">Total Doctors</div>
          <div className="text-2xl font-bold text-[#101828] mt-1">{payrolls.length}</div>
        </div>
        <div className="bg-green-900/30 border border-green-500/20 rounded-xl p-4">
          <div className="text-sm text-gray-400">Total Revenue</div>
          <div className="text-2xl font-bold text-green-400 mt-1">PKR {totalRevenue.toLocaleString()}</div>
        </div>
        <div className="bg-yellow-900/30 border border-yellow-500/20 rounded-xl p-4">
          <div className="text-sm text-gray-400">Total Payable ({pendingCount} pending)</div>
          <div className="text-2xl font-bold text-yellow-400 mt-1">PKR {totalPayable.toLocaleString()}</div>
        </div>
      </div>

      <div className="bg-white border border-gray-200 rounded-xl overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-gray-200 text-gray-400 text-xs uppercase">
              <th className="px-4 py-3 text-left">Doctor</th>
              <th className="px-4 py-3 text-left">Specialization</th>
              <th className="px-4 py-3 text-right">Consultations</th>
              <th className="px-4 py-3 text-right">Revenue</th>
              <th className="px-4 py-3 text-right">Fixed Salary</th>
              <th className="px-4 py-3 text-right">Total</th>
              <th className="px-4 py-3 text-left">Status</th>
              <th className="px-4 py-3 text-left">Actions</th>
            </tr>
          </thead>
          <tbody>
            {payrolls.length === 0 ? (
              <tr><td colSpan={8} className="px-4 py-8 text-center text-gray-500">No payroll data — generate first</td></tr>
            ) : payrolls.map((p: any) => (
              <tr key={p.id} className="border-b border-gray-200 hover:bg-gray-50">
                <td className="px-4 py-3 text-[#101828] font-medium">{p.doctor_name}</td>
                <td className="px-4 py-3 text-blue-300">{p.specialization || '—'}</td>
                <td className="px-4 py-3 text-right text-gray-700">{p.consultations_count}</td>
                <td className="px-4 py-3 text-right text-gray-700">PKR {p.consultation_revenue?.toLocaleString()}</td>
                <td className="px-4 py-3 text-right text-gray-700">PKR {p.fixed_salary?.toLocaleString()}</td>
                <td className="px-4 py-3 text-right text-[#101828] font-semibold">PKR {p.total_amount?.toLocaleString()}</td>
                <td className="px-4 py-3">
                  <span className={`px-2 py-1 rounded-full text-xs font-medium ${p.status === 'paid' ? 'bg-green-500/20 text-green-300' : 'bg-yellow-500/20 text-yellow-300'}`}>
                    {p.status}
                  </span>
                </td>
                <td className="px-4 py-3">
                  {p.status === 'pending' && (
                    <button onClick={() => markPaid(p.id)} className="text-xs text-green-400 hover:underline">Mark Paid</button>
                  )}
                  {p.status === 'paid' && <span className="text-xs text-gray-500">{p.payment_date}</span>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <Modal open={showGenModal} onClose={() => setShowGenModal(false)} title="Generate Payroll">
        <div className="space-y-4">
          <div className="bg-blue-900/20 border border-blue-500/20 rounded-lg p-3 text-sm text-blue-300">
            Generating payroll for <strong>{month}</strong>. This will calculate consultations and create payroll records for all active doctors.
          </div>
          <div>
            <label className="block text-sm text-gray-400 mb-1">Fixed Salary per Doctor (PKR)</label>
            <input type="number" value={fixedSalary} onChange={e => setFixedSalary(e.target.value)} className="w-full px-3 py-2 bg-white border border-gray-200 rounded-lg text-[#101828] text-sm focus:outline-none focus:border-blue-500" />
          </div>
          <div className="flex justify-end gap-3">
            <Button variant="ghost" onClick={() => setShowGenModal(false)}>Cancel</Button>
            <Button onClick={generate} disabled={loading}>{loading ? 'Generating...' : 'Generate Payroll'}</Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}

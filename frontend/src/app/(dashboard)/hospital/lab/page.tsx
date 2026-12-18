'use client';

import { useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { PageHeader } from '@/components/ui/PageHeader';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { Plus } from 'lucide-react';
import toast from 'react-hot-toast';

const emptyForm = { patient_id: '', test_name: '', result: '', normal_range: '', status: 'pending', fee: '' };

export default function LabPage() {
  const [tests, setTests] = useState<any[]>([]);
  const [patients, setPatients] = useState<any[]>([]);
  const [showModal, setShowModal] = useState(false);
  const [form, setForm] = useState({ ...emptyForm });
  const [loading, setLoading] = useState(false);

  const fetchTests = () => api.get('/hospital/lab').then(r => setTests(r.data || []));
  useEffect(() => {
    fetchTests();
    api.get('/hospital/patients').then(r => setPatients(r.data || []));
  }, []);

  const set = (k: string, v: string) => setForm(f => ({ ...f, [k]: v }));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      await api.post('/hospital/lab', { ...form, fee: parseFloat(form.fee) || 0 });
      toast.success('Lab test created');
      setShowModal(false);
      setForm({ ...emptyForm });
      fetchTests();
    } catch { toast.error('Failed'); } finally { setLoading(false); }
  };

  const markComplete = async (id: string, result: string) => {
    try {
      await api.put(`/hospital/lab/${id}`, { status: 'completed', result });
      toast.success('Marked complete');
      fetchTests();
    } catch { toast.error('Failed'); }
  };

  return (
    <div className="p-6 space-y-6">
      <PageHeader title="Laboratory" actions={<Button onClick={() => setShowModal(true)}><Plus size={15} className="mr-1" /> New Test</Button>} />

      <div className="bg-white border border-gray-200 rounded-xl overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-gray-200 text-gray-400 text-xs uppercase">
              <th className="px-4 py-3 text-left">Test #</th>
              <th className="px-4 py-3 text-left">Patient</th>
              <th className="px-4 py-3 text-left">Test</th>
              <th className="px-4 py-3 text-left">Result</th>
              <th className="px-4 py-3 text-left">Normal Range</th>
              <th className="px-4 py-3 text-left">Fee</th>
              <th className="px-4 py-3 text-left">Status</th>
              <th className="px-4 py-3 text-left">Actions</th>
            </tr>
          </thead>
          <tbody>
            {tests.length === 0 ? (
              <tr><td colSpan={8} className="px-4 py-8 text-center text-gray-500">No lab tests yet</td></tr>
            ) : tests.map((t: any) => (
              <tr key={t.id} className="border-b border-gray-200 hover:bg-gray-50">
                <td className="px-4 py-3 font-mono text-gray-700">{t.test_number}</td>
                <td className="px-4 py-3 text-[#101828]">{t.patient_name}</td>
                <td className="px-4 py-3 text-gray-700">{t.test_name}</td>
                <td className="px-4 py-3 text-gray-400">{t.result || '—'}</td>
                <td className="px-4 py-3 text-gray-400">{t.normal_range || '—'}</td>
                <td className="px-4 py-3 text-gray-700">PKR {t.fee?.toLocaleString()}</td>
                <td className="px-4 py-3">
                  <span className={`px-2 py-1 rounded-full text-xs font-medium ${t.status === 'completed' ? 'bg-green-500/20 text-green-300' : 'bg-yellow-500/20 text-yellow-300'}`}>
                    {t.status}
                  </span>
                </td>
                <td className="px-4 py-3">
                  {t.status === 'pending' && (
                    <button onClick={() => {
                      const result = window.prompt('Enter result:');
                      if (result !== null) markComplete(t.id, result);
                    }} className="text-xs text-blue-400 hover:underline">Enter Result</button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <Modal open={showModal} onClose={() => setShowModal(false)} title="New Lab Test">
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm text-gray-400 mb-1">Patient *</label>
            <select required value={form.patient_id} onChange={e => set('patient_id', e.target.value)} className="w-full px-3 py-2 bg-white border border-gray-200 rounded-lg text-[#101828] text-sm focus:outline-none focus:border-blue-500">
              <option value="">Select patient...</option>
              {patients.map((p: any) => <option key={p.id} value={p.id}>{p.name} ({p.patient_number})</option>)}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="col-span-2">
              <label className="block text-sm text-gray-400 mb-1">Test Name *</label>
              <input required value={form.test_name} onChange={e => set('test_name', e.target.value)} placeholder="CBC, LFT, Blood Sugar..." className="w-full px-3 py-2 bg-white border border-gray-200 rounded-lg text-[#101828] text-sm focus:outline-none focus:border-blue-500" />
            </div>
            <div>
              <label className="block text-sm text-gray-400 mb-1">Normal Range</label>
              <input value={form.normal_range} onChange={e => set('normal_range', e.target.value)} className="w-full px-3 py-2 bg-white border border-gray-200 rounded-lg text-[#101828] text-sm focus:outline-none focus:border-blue-500" />
            </div>
            <div>
              <label className="block text-sm text-gray-400 mb-1">Fee (PKR)</label>
              <input type="number" value={form.fee} onChange={e => set('fee', e.target.value)} className="w-full px-3 py-2 bg-white border border-gray-200 rounded-lg text-[#101828] text-sm focus:outline-none focus:border-blue-500" />
            </div>
          </div>
          <div className="flex justify-end gap-3 pt-2">
            <Button type="button" variant="ghost" onClick={() => setShowModal(false)}>Cancel</Button>
            <Button type="submit" disabled={loading}>{loading ? 'Saving...' : 'Create Test'}</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

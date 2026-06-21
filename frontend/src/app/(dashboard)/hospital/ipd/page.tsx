'use client';

import { useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { PageHeader } from '@/components/ui/PageHeader';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { Plus } from 'lucide-react';
import toast from 'react-hot-toast';

const emptyForm = {
  patient_id: '', doctor_id: '', ward: '', bed_number: '', diagnosis: '', notes: '', daily_rate: '',
};

export default function IPDPage() {
  const [admissions, setAdmissions] = useState<any[]>([]);
  const [patients, setPatients] = useState<any[]>([]);
  const [showModal, setShowModal] = useState(false);
  const [form, setForm] = useState({ ...emptyForm });
  const [loading, setLoading] = useState(false);

  const fetch = () => {
    api.get('/hospital/ipd').then(r => setAdmissions(r.data || []));
  };

  useEffect(() => {
    fetch();
    api.get('/hospital/patients').then(r => setPatients(r.data || []));
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      await api.post('/hospital/ipd', { ...form, daily_rate: parseFloat(form.daily_rate) || 0 });
      toast.success('Admission created');
      setShowModal(false);
      setForm({ ...emptyForm });
      fetch();
    } catch {
      toast.error('Failed to create admission');
    } finally {
      setLoading(false);
    }
  };

  const discharge = async (id: string) => {
    try {
      await api.put(`/hospital/ipd/${id}`, { status: 'discharged' });
      toast.success('Patient discharged');
      fetch();
    } catch {
      toast.error('Failed');
    }
  };

  const set = (k: string, v: string) => setForm(f => ({ ...f, [k]: v }));

  return (
    <div className="p-6 space-y-6">
      <PageHeader
        title="IPD Admissions"
        actions={
          <Button onClick={() => setShowModal(true)}>
            <Plus size={15} className="mr-1" /> New Admission
          </Button>
        }
      />

      <div className="bg-gray-900/50 border border-white/10 rounded-xl overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-white/10 text-gray-400 text-xs uppercase">
              <th className="px-4 py-3 text-left">Admission #</th>
              <th className="px-4 py-3 text-left">Patient</th>
              <th className="px-4 py-3 text-left">Ward</th>
              <th className="px-4 py-3 text-left">Bed</th>
              <th className="px-4 py-3 text-left">Daily Rate</th>
              <th className="px-4 py-3 text-left">Status</th>
              <th className="px-4 py-3 text-left">Actions</th>
            </tr>
          </thead>
          <tbody>
            {admissions.length === 0 ? (
              <tr><td colSpan={7} className="px-4 py-8 text-center text-gray-500">No admissions yet</td></tr>
            ) : (
              admissions.map((a: any) => (
                <tr key={a.id} className="border-b border-white/5 hover:bg-white/5">
                  <td className="px-4 py-3 font-mono text-gray-300">{a.admission_number}</td>
                  <td className="px-4 py-3 text-white">{a.patient_name}</td>
                  <td className="px-4 py-3 text-gray-400">{a.ward || '—'}</td>
                  <td className="px-4 py-3 text-gray-400">{a.bed_number || '—'}</td>
                  <td className="px-4 py-3 text-gray-300">PKR {a.daily_rate?.toLocaleString()}</td>
                  <td className="px-4 py-3">
                    <span className={`px-2 py-1 rounded-full text-xs font-medium ${
                      a.status === 'admitted' ? 'bg-blue-500/20 text-blue-300' : 'bg-green-500/20 text-green-300'
                    }`}>
                      {a.status}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    {a.status === 'admitted' && (
                      <button onClick={() => discharge(a.id)} className="text-xs text-yellow-400 hover:underline">
                        Discharge
                      </button>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <Modal open={showModal} onClose={() => setShowModal(false)} title="New IPD Admission">
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm text-gray-400 mb-1">Patient *</label>
            <select required value={form.patient_id} onChange={e => set('patient_id', e.target.value)}
              className="w-full px-3 py-2 bg-gray-800 border border-white/10 rounded-lg text-white text-sm focus:outline-none focus:border-blue-500">
              <option value="">Select patient...</option>
              {patients.map((p: any) => <option key={p.id} value={p.id}>{p.name} ({p.patient_number})</option>)}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm text-gray-400 mb-1">Ward</label>
              <input value={form.ward} onChange={e => set('ward', e.target.value)}
                className="w-full px-3 py-2 bg-gray-800 border border-white/10 rounded-lg text-white text-sm focus:outline-none focus:border-blue-500" />
            </div>
            <div>
              <label className="block text-sm text-gray-400 mb-1">Bed Number</label>
              <input value={form.bed_number} onChange={e => set('bed_number', e.target.value)}
                className="w-full px-3 py-2 bg-gray-800 border border-white/10 rounded-lg text-white text-sm focus:outline-none focus:border-blue-500" />
            </div>
            <div>
              <label className="block text-sm text-gray-400 mb-1">Doctor</label>
              <input value={form.doctor_id} onChange={e => set('doctor_id', e.target.value)}
                className="w-full px-3 py-2 bg-gray-800 border border-white/10 rounded-lg text-white text-sm focus:outline-none focus:border-blue-500" />
            </div>
            <div>
              <label className="block text-sm text-gray-400 mb-1">Daily Rate (PKR)</label>
              <input type="number" value={form.daily_rate} onChange={e => set('daily_rate', e.target.value)}
                className="w-full px-3 py-2 bg-gray-800 border border-white/10 rounded-lg text-white text-sm focus:outline-none focus:border-blue-500" />
            </div>
          </div>
          <div>
            <label className="block text-sm text-gray-400 mb-1">Diagnosis</label>
            <textarea value={form.diagnosis} onChange={e => set('diagnosis', e.target.value)} rows={2}
              className="w-full px-3 py-2 bg-gray-800 border border-white/10 rounded-lg text-white text-sm focus:outline-none focus:border-blue-500" />
          </div>
          <div className="flex justify-end gap-3 pt-2">
            <Button type="button" variant="ghost" onClick={() => setShowModal(false)}>Cancel</Button>
            <Button type="submit" disabled={loading}>{loading ? 'Saving...' : 'Admit Patient'}</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

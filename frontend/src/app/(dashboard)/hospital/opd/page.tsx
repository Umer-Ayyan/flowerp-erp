'use client';

import { useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { PageHeader } from '@/components/ui/PageHeader';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { Plus } from 'lucide-react';
import toast from 'react-hot-toast';
import Link from 'next/link';

const emptyForm = {
  patient_id: '', chief_complaint: '', diagnosis: '', prescription: '', notes: '', fee_amount: '', doctor_id: '',
};

const statusColor: Record<string, string> = {
  waiting: 'bg-yellow-500/20 text-yellow-300',
  in_progress: 'bg-blue-500/20 text-blue-300',
  completed: 'bg-green-500/20 text-green-300',
};

export default function OPDPage() {
  const [visits, setVisits] = useState<any[]>([]);
  const [patients, setPatients] = useState<any[]>([]);
  const [doctors, setDoctors] = useState<any[]>([]);
  const [showModal, setShowModal] = useState(false);
  const [form, setForm] = useState({ ...emptyForm });
  const [loading, setLoading] = useState(false);

  const fetchVisits = () => {
    api.get('/hospital/opd').then(r => setVisits(r.data || []));
  };

  useEffect(() => {
    fetchVisits();
    api.get('/hospital/patients').then(r => setPatients(r.data || []));
    api.get('/hospital/doctors').then(r => setDoctors(r.data || []));
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      await api.post('/hospital/opd', { ...form, fee_amount: parseFloat(form.fee_amount) || 0 });
      toast.success('OPD visit created');
      setShowModal(false);
      setForm({ ...emptyForm });
      fetchVisits();
    } catch {
      toast.error('Failed to create visit');
    } finally {
      setLoading(false);
    }
  };

  const updateStatus = async (id: string, status: string) => {
    try {
      await api.put(`/hospital/opd/${id}`, { status });
      fetchVisits();
    } catch {
      toast.error('Update failed');
    }
  };

  const set = (k: string, v: string) => setForm(f => ({ ...f, [k]: v }));

  return (
    <div className="p-6 space-y-6">
      <PageHeader
        title="OPD Visits"
        actions={
          <Button onClick={() => setShowModal(true)}>
            <Plus size={15} className="mr-1" /> New Visit
          </Button>
        }
      />

      <div className="bg-white border border-gray-200 rounded-xl overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-gray-200 text-gray-400 text-xs uppercase">
              <th className="px-4 py-3 text-left">Visit #</th>
              <th className="px-4 py-3 text-left">Patient</th>
              <th className="px-4 py-3 text-left">Complaint</th>
              <th className="px-4 py-3 text-left">Diagnosis</th>
              <th className="px-4 py-3 text-left">Doctor</th>
              <th className="px-4 py-3 text-left">Fee</th>
              <th className="px-4 py-3 text-left">Status</th>
              <th className="px-4 py-3 text-left">Actions</th>
            </tr>
          </thead>
          <tbody>
            {visits.length === 0 ? (
              <tr><td colSpan={8} className="px-4 py-8 text-center text-gray-500">No visits yet</td></tr>
            ) : (
              visits.map((v: any) => (
                <tr key={v.id} className="border-b border-gray-200 hover:bg-gray-50">
                  <td className="px-4 py-3 font-mono text-gray-700">{v.visit_number}</td>
                  <td className="px-4 py-3 text-[#101828]">{v.patient_name}</td>
                  <td className="px-4 py-3 text-gray-400">{v.chief_complaint || '—'}</td>
                  <td className="px-4 py-3 text-gray-400">{v.diagnosis || '—'}</td>
                  <td className="px-4 py-3 text-blue-300">{v.doctor_name || v.referring_doctor || '—'}</td>
                  <td className="px-4 py-3 text-gray-700">{v.fee_amount ? `PKR ${v.fee_amount}` : '—'}</td>
                  <td className="px-4 py-3">
                    <span className={`px-2 py-1 rounded-full text-xs font-medium ${statusColor[v.status] || 'bg-gray-100 text-gray-300'}`}>
                      {v.status?.replace('_', ' ')}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex gap-3 text-xs">
                      {v.status !== 'completed' && (
                        <button onClick={() => updateStatus(v.id, v.status === 'waiting' ? 'in_progress' : 'completed')} className="text-blue-400 hover:underline">
                          {v.status === 'waiting' ? 'Start' : 'Complete'}
                        </button>
                      )}
                      <Link href={`/hospital/vitals?patient_id=${v.patient_id}`} className="text-gray-400 hover:underline">Vitals</Link>
                      <Link href={`/hospital/prescriptions?patient_id=${v.patient_id}`} className="text-purple-400 hover:underline">Rx</Link>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <Modal open={showModal} onClose={() => setShowModal(false)} title="New OPD Visit">
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm text-gray-400 mb-1">Patient *</label>
            <select required value={form.patient_id} onChange={e => set('patient_id', e.target.value)}
              className="w-full px-3 py-2 bg-white border border-gray-200 rounded-lg text-[#101828] text-sm focus:outline-none focus:border-blue-500">
              <option value="">Select patient...</option>
              {patients.map((p: any) => <option key={p.id} value={p.id}>{p.name} ({p.patient_number})</option>)}
            </select>
          </div>
          <div>
            <label className="block text-sm text-gray-400 mb-1">Doctor</label>
            <select value={form.doctor_id} onChange={e => set('doctor_id', e.target.value)}
              className="w-full px-3 py-2 bg-white border border-gray-200 rounded-lg text-[#101828] text-sm focus:outline-none focus:border-blue-500">
              <option value="">Select doctor...</option>
              {doctors.filter((d: any) => d.status === 'active').map((d: any) => <option key={d.id} value={d.id}>{d.name} — {d.specialization}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-sm text-gray-400 mb-1">Chief Complaint</label>
            <textarea value={form.chief_complaint} onChange={e => set('chief_complaint', e.target.value)} rows={2}
              className="w-full px-3 py-2 bg-white border border-gray-200 rounded-lg text-[#101828] text-sm focus:outline-none focus:border-blue-500" />
          </div>
          <div>
            <label className="block text-sm text-gray-400 mb-1">Diagnosis</label>
            <textarea value={form.diagnosis} onChange={e => set('diagnosis', e.target.value)} rows={2}
              className="w-full px-3 py-2 bg-white border border-gray-200 rounded-lg text-[#101828] text-sm focus:outline-none focus:border-blue-500" />
          </div>
          <div>
            <label className="block text-sm text-gray-400 mb-1">Prescription Notes</label>
            <textarea value={form.prescription} onChange={e => set('prescription', e.target.value)} rows={3}
              className="w-full px-3 py-2 bg-white border border-gray-200 rounded-lg text-[#101828] text-sm focus:outline-none focus:border-blue-500" />
          </div>
          <div>
            <label className="block text-sm text-gray-400 mb-1">Fee Amount</label>
            <input type="number" value={form.fee_amount} onChange={e => set('fee_amount', e.target.value)}
              className="w-full px-3 py-2 bg-white border border-gray-200 rounded-lg text-[#101828] text-sm focus:outline-none focus:border-blue-500" />
          </div>
          <div className="flex justify-end gap-3 pt-2">
            <Button type="button" variant="ghost" onClick={() => setShowModal(false)}>Cancel</Button>
            <Button type="submit" disabled={loading}>{loading ? 'Saving...' : 'Create Visit'}</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

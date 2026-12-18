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
  patient_id: '', attending_doctor_id: '', ward_id: '', bed_id: '', diagnosis: '', notes: '', daily_rate: '',
};

export default function IPDPage() {
  const [admissions, setAdmissions] = useState<any[]>([]);
  const [patients, setPatients] = useState<any[]>([]);
  const [doctors, setDoctors] = useState<any[]>([]);
  const [wards, setWards] = useState<any[]>([]);
  const [beds, setBeds] = useState<any[]>([]);
  const [showModal, setShowModal] = useState(false);
  const [form, setForm] = useState({ ...emptyForm });
  const [loading, setLoading] = useState(false);

  const fetchAdmissions = () => {
    api.get('/hospital/ipd').then(r => setAdmissions(r.data || []));
  };

  useEffect(() => {
    fetchAdmissions();
    api.get('/hospital/patients').then(r => setPatients(r.data || []));
    api.get('/hospital/doctors').then(r => setDoctors(r.data || []));
    api.get('/hospital/wards').then(r => setWards(r.data || []));
  }, []);

  const onWardChange = (wardId: string) => {
    setForm(f => ({ ...f, ward_id: wardId, bed_id: '' }));
    if (wardId) {
      api.get('/hospital/beds', { params: { ward_id: wardId } }).then(r => setBeds((r.data || []).filter((b: any) => b.status === 'available')));
    } else {
      setBeds([]);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const selectedWard = wards.find((w: any) => w.id === form.ward_id);
      const selectedBed = beds.find((b: any) => b.id === form.bed_id);
      await api.post('/hospital/ipd', {
        ...form,
        ward: selectedWard?.name,
        bed_number: selectedBed?.bed_number,
        daily_rate: parseFloat(form.daily_rate) || (selectedWard?.daily_rate || 0),
      });
      toast.success('Admission created');
      setShowModal(false);
      setForm({ ...emptyForm });
      fetchAdmissions();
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
      fetchAdmissions();
    } catch {
      toast.error('Failed');
    }
  };

  const generateBill = async (admissionId: string) => {
    try {
      const res = await api.post('/hospital/bills/generate-ipd', { admission_id: admissionId });
      toast.success(`Bill ${res.data.bill_number} generated — PKR ${res.data.total?.toLocaleString()}`);
    } catch {
      toast.error('Failed to generate bill');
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

      <div className="bg-white border border-gray-200 rounded-xl overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-gray-200 text-gray-400 text-xs uppercase">
              <th className="px-4 py-3 text-left">Admission #</th>
              <th className="px-4 py-3 text-left">Patient</th>
              <th className="px-4 py-3 text-left">Doctor</th>
              <th className="px-4 py-3 text-left">Ward</th>
              <th className="px-4 py-3 text-left">Bed</th>
              <th className="px-4 py-3 text-left">Daily Rate</th>
              <th className="px-4 py-3 text-left">Status</th>
              <th className="px-4 py-3 text-left">Actions</th>
            </tr>
          </thead>
          <tbody>
            {admissions.length === 0 ? (
              <tr><td colSpan={8} className="px-4 py-8 text-center text-gray-500">No admissions yet</td></tr>
            ) : (
              admissions.map((a: any) => (
                <tr key={a.id} className="border-b border-gray-200 hover:bg-gray-50">
                  <td className="px-4 py-3 font-mono text-gray-700">{a.admission_number}</td>
                  <td className="px-4 py-3 text-[#101828]">{a.patient_name}</td>
                  <td className="px-4 py-3 text-blue-300">{a.attending_doctor_name || a.doctor_id || '—'}</td>
                  <td className="px-4 py-3 text-gray-400">{a.ward || '—'}</td>
                  <td className="px-4 py-3 text-gray-400">{a.bed_number || '—'}</td>
                  <td className="px-4 py-3 text-gray-700">PKR {a.daily_rate?.toLocaleString()}</td>
                  <td className="px-4 py-3">
                    <span className={`px-2 py-1 rounded-full text-xs font-medium ${
                      a.status === 'admitted' ? 'bg-blue-500/20 text-blue-300' : 'bg-green-500/20 text-green-300'
                    }`}>
                      {a.status}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex gap-3 text-xs">
                      {a.status === 'admitted' && (
                        <>
                          <button onClick={() => discharge(a.id)} className="text-yellow-400 hover:underline">Discharge</button>
                          <button onClick={() => generateBill(a.id)} className="text-green-400 hover:underline">Bill</button>
                          <Link href={`/hospital/vitals?patient_id=${a.patient_id}`} className="text-purple-400 hover:underline">Vitals</Link>
                        </>
                      )}
                    </div>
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
              className="w-full px-3 py-2 bg-white border border-gray-200 rounded-lg text-[#101828] text-sm focus:outline-none focus:border-blue-500">
              <option value="">Select patient...</option>
              {patients.map((p: any) => <option key={p.id} value={p.id}>{p.name} ({p.patient_number})</option>)}
            </select>
          </div>
          <div>
            <label className="block text-sm text-gray-400 mb-1">Attending Doctor</label>
            <select value={form.attending_doctor_id} onChange={e => set('attending_doctor_id', e.target.value)}
              className="w-full px-3 py-2 bg-white border border-gray-200 rounded-lg text-[#101828] text-sm focus:outline-none focus:border-blue-500">
              <option value="">Select doctor...</option>
              {doctors.filter((d: any) => d.status === 'active').map((d: any) => <option key={d.id} value={d.id}>{d.name} — {d.specialization}</option>)}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm text-gray-400 mb-1">Ward</label>
              <select value={form.ward_id} onChange={e => onWardChange(e.target.value)}
                className="w-full px-3 py-2 bg-white border border-gray-200 rounded-lg text-[#101828] text-sm focus:outline-none focus:border-blue-500">
                <option value="">Select ward...</option>
                {wards.map((w: any) => <option key={w.id} value={w.id}>{w.name} ({w.available_beds} available)</option>)}
              </select>
            </div>
            <div>
              <label className="block text-sm text-gray-400 mb-1">Bed</label>
              <select value={form.bed_id} onChange={e => set('bed_id', e.target.value)} disabled={!form.ward_id}
                className="w-full px-3 py-2 bg-white border border-gray-200 rounded-lg text-[#101828] text-sm focus:outline-none focus:border-blue-500 disabled:opacity-50">
                <option value="">Select bed...</option>
                {beds.map((b: any) => <option key={b.id} value={b.id}>{b.bed_number}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-sm text-gray-400 mb-1">Daily Rate (PKR)</label>
              <input type="number" value={form.daily_rate} onChange={e => set('daily_rate', e.target.value)}
                className="w-full px-3 py-2 bg-white border border-gray-200 rounded-lg text-[#101828] text-sm focus:outline-none focus:border-blue-500" />
            </div>
          </div>
          <div>
            <label className="block text-sm text-gray-400 mb-1">Diagnosis</label>
            <textarea value={form.diagnosis} onChange={e => set('diagnosis', e.target.value)} rows={2}
              className="w-full px-3 py-2 bg-white border border-gray-200 rounded-lg text-[#101828] text-sm focus:outline-none focus:border-blue-500" />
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

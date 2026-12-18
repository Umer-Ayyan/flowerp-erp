'use client';

import { useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { PageHeader } from '@/components/ui/PageHeader';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { Plus, UserCheck } from 'lucide-react';
import toast from 'react-hot-toast';

const emptyForm = {
  name: '', specialization: '', phone: '', email: '', qualification: '',
  consultation_fee: '', availability: '', status: 'active',
};

export default function DoctorsPage() {
  const [doctors, setDoctors] = useState<any[]>([]);
  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState<any>(null);
  const [form, setForm] = useState({ ...emptyForm });
  const [loading, setLoading] = useState(false);

  const fetchDoctors = () => api.get('/hospital/doctors').then(r => setDoctors(r.data || []));
  useEffect(() => { fetchDoctors(); }, []);

  const openAdd = () => { setEditing(null); setForm({ ...emptyForm }); setShowModal(true); };
  const openEdit = (d: any) => {
    setEditing(d);
    setForm({ name: d.name, specialization: d.specialization || '', phone: d.phone || '', email: d.email || '', qualification: d.qualification || '', consultation_fee: String(d.consultation_fee || ''), availability: d.availability || '', status: d.status || 'active' });
    setShowModal(true);
  };

  const set = (k: string, v: string) => setForm(f => ({ ...f, [k]: v }));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const payload = { ...form, consultation_fee: parseFloat(form.consultation_fee) || 0 };
      if (editing) {
        await api.put(`/hospital/doctors/${editing.id}`, payload);
        toast.success('Doctor updated');
      } else {
        await api.post('/hospital/doctors', payload);
        toast.success('Doctor added');
      }
      setShowModal(false);
      fetchDoctors();
    } catch {
      toast.error('Failed to save doctor');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="p-6 space-y-6">
      <PageHeader
        title="Doctors"
        actions={<Button onClick={openAdd}><Plus size={15} className="mr-1" /> Add Doctor</Button>}
      />

      <div className="bg-white border border-gray-200 rounded-xl overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-gray-200 text-gray-400 text-xs uppercase">
              <th className="px-4 py-3 text-left">Doc #</th>
              <th className="px-4 py-3 text-left">Name</th>
              <th className="px-4 py-3 text-left">Specialization</th>
              <th className="px-4 py-3 text-left">Qualification</th>
              <th className="px-4 py-3 text-left">Phone</th>
              <th className="px-4 py-3 text-left">Fee</th>
              <th className="px-4 py-3 text-left">Status</th>
              <th className="px-4 py-3 text-left">Actions</th>
            </tr>
          </thead>
          <tbody>
            {doctors.length === 0 ? (
              <tr><td colSpan={8} className="px-4 py-8 text-center text-gray-500">No doctors yet</td></tr>
            ) : doctors.map((d: any) => (
              <tr key={d.id} className="border-b border-gray-200 hover:bg-gray-50">
                <td className="px-4 py-3 font-mono text-gray-700">{d.doctor_number}</td>
                <td className="px-4 py-3 text-[#101828] font-medium">{d.name}</td>
                <td className="px-4 py-3 text-blue-300">{d.specialization || '—'}</td>
                <td className="px-4 py-3 text-gray-400">{d.qualification || '—'}</td>
                <td className="px-4 py-3 text-gray-400">{d.phone || '—'}</td>
                <td className="px-4 py-3 text-gray-700">PKR {d.consultation_fee?.toLocaleString() || 0}</td>
                <td className="px-4 py-3">
                  <span className={`px-2 py-1 rounded-full text-xs font-medium ${d.status === 'active' ? 'bg-green-500/20 text-green-300' : 'bg-red-500/20 text-red-300'}`}>
                    {d.status}
                  </span>
                </td>
                <td className="px-4 py-3">
                  <button onClick={() => openEdit(d)} className="text-xs text-blue-400 hover:underline">Edit</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <Modal open={showModal} onClose={() => setShowModal(false)} title={editing ? 'Edit Doctor' : 'Add Doctor'}>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div className="col-span-2">
              <label className="block text-sm text-gray-400 mb-1">Full Name *</label>
              <input required value={form.name} onChange={e => set('name', e.target.value)} className="w-full px-3 py-2 bg-white border border-gray-200 rounded-lg text-[#101828] text-sm focus:outline-none focus:border-blue-500" />
            </div>
            <div>
              <label className="block text-sm text-gray-400 mb-1">Specialization</label>
              <input value={form.specialization} onChange={e => set('specialization', e.target.value)} placeholder="Cardiology, ENT, General..." className="w-full px-3 py-2 bg-white border border-gray-200 rounded-lg text-[#101828] text-sm focus:outline-none focus:border-blue-500" />
            </div>
            <div>
              <label className="block text-sm text-gray-400 mb-1">Qualification</label>
              <input value={form.qualification} onChange={e => set('qualification', e.target.value)} placeholder="MBBS, FCPS, MD..." className="w-full px-3 py-2 bg-white border border-gray-200 rounded-lg text-[#101828] text-sm focus:outline-none focus:border-blue-500" />
            </div>
            <div>
              <label className="block text-sm text-gray-400 mb-1">Phone</label>
              <input value={form.phone} onChange={e => set('phone', e.target.value)} className="w-full px-3 py-2 bg-white border border-gray-200 rounded-lg text-[#101828] text-sm focus:outline-none focus:border-blue-500" />
            </div>
            <div>
              <label className="block text-sm text-gray-400 mb-1">Email</label>
              <input type="email" value={form.email} onChange={e => set('email', e.target.value)} className="w-full px-3 py-2 bg-white border border-gray-200 rounded-lg text-[#101828] text-sm focus:outline-none focus:border-blue-500" />
            </div>
            <div>
              <label className="block text-sm text-gray-400 mb-1">Consultation Fee (PKR)</label>
              <input type="number" value={form.consultation_fee} onChange={e => set('consultation_fee', e.target.value)} className="w-full px-3 py-2 bg-white border border-gray-200 rounded-lg text-[#101828] text-sm focus:outline-none focus:border-blue-500" />
            </div>
            <div>
              <label className="block text-sm text-gray-400 mb-1">Status</label>
              <select value={form.status} onChange={e => set('status', e.target.value)} className="w-full px-3 py-2 bg-white border border-gray-200 rounded-lg text-[#101828] text-sm focus:outline-none focus:border-blue-500">
                <option value="active">Active</option>
                <option value="inactive">Inactive</option>
              </select>
            </div>
          </div>
          <div className="flex justify-end gap-3 pt-2">
            <Button type="button" variant="ghost" onClick={() => setShowModal(false)}>Cancel</Button>
            <Button type="submit" disabled={loading}>{loading ? 'Saving...' : editing ? 'Update' : 'Add Doctor'}</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

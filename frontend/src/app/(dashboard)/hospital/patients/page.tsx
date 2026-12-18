'use client';

import { useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { PageHeader } from '@/components/ui/PageHeader';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { Plus, Search } from 'lucide-react';
import toast from 'react-hot-toast';

const emptyForm = {
  name: '', age: '', gender: 'male', phone: '', address: '',
  blood_group: '', emergency_contact: '', emergency_phone: '',
};

export default function PatientsPage() {
  const [patients, setPatients] = useState<any[]>([]);
  const [search, setSearch] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [form, setForm] = useState({ ...emptyForm });
  const [loading, setLoading] = useState(false);

  const fetchPatients = () => {
    api.get(`/hospital/patients${search ? `?search=${search}` : ''}`).then(r => setPatients(r.data || []));
  };

  useEffect(() => { fetchPatients(); }, [search]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      await api.post('/hospital/patients', { ...form, age: form.age ? parseInt(form.age) : undefined });
      toast.success('Patient created');
      setShowModal(false);
      setForm({ ...emptyForm });
      fetchPatients();
    } catch {
      toast.error('Failed to create patient');
    } finally {
      setLoading(false);
    }
  };

  const set = (k: string, v: string) => setForm(f => ({ ...f, [k]: v }));

  return (
    <div className="p-6 space-y-6">
      <PageHeader
        title="Patients"
        actions={
          <Button onClick={() => setShowModal(true)}>
            <Plus size={15} className="mr-1" /> New Patient
          </Button>
        }
      />

      {/* Search */}
      <div className="relative max-w-xs">
        <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
        <input
          value={search}
          onChange={e => setSearch(e.target.value)}
          placeholder="Search patients..."
          className="w-full pl-9 pr-4 py-2 bg-white border border-gray-200 rounded-lg text-sm text-[#101828] placeholder-gray-500 focus:outline-none focus:border-blue-500"
        />
      </div>

      {/* Table */}
      <div className="bg-white border border-gray-200 rounded-xl overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-gray-200 text-gray-400 text-xs uppercase">
              <th className="px-4 py-3 text-left">Patient #</th>
              <th className="px-4 py-3 text-left">Name</th>
              <th className="px-4 py-3 text-left">Age</th>
              <th className="px-4 py-3 text-left">Gender</th>
              <th className="px-4 py-3 text-left">Blood Group</th>
              <th className="px-4 py-3 text-left">Phone</th>
            </tr>
          </thead>
          <tbody>
            {patients.length === 0 ? (
              <tr><td colSpan={6} className="px-4 py-8 text-center text-gray-500">No patients found</td></tr>
            ) : (
              patients.map((p: any) => (
                <tr key={p.id} className="border-b border-gray-200 hover:bg-gray-50">
                  <td className="px-4 py-3 text-gray-700 font-mono">{p.patient_number}</td>
                  <td className="px-4 py-3 text-[#101828] font-medium">{p.name}</td>
                  <td className="px-4 py-3 text-gray-400">{p.age ?? '—'}</td>
                  <td className="px-4 py-3 text-gray-400 capitalize">{p.gender ?? '—'}</td>
                  <td className="px-4 py-3 text-gray-400">{p.blood_group || '—'}</td>
                  <td className="px-4 py-3 text-gray-400">{p.phone || '—'}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* New Patient Modal */}
      <Modal open={showModal} onClose={() => setShowModal(false)} title="New Patient">
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div className="col-span-2">
              <label className="block text-sm text-gray-400 mb-1">Full Name *</label>
              <input required value={form.name} onChange={e => set('name', e.target.value)}
                className="w-full px-3 py-2 bg-white border border-gray-200 rounded-lg text-[#101828] text-sm focus:outline-none focus:border-blue-500" />
            </div>
            <div>
              <label className="block text-sm text-gray-400 mb-1">Age</label>
              <input type="number" value={form.age} onChange={e => set('age', e.target.value)}
                className="w-full px-3 py-2 bg-white border border-gray-200 rounded-lg text-[#101828] text-sm focus:outline-none focus:border-blue-500" />
            </div>
            <div>
              <label className="block text-sm text-gray-400 mb-1">Gender</label>
              <select value={form.gender} onChange={e => set('gender', e.target.value)}
                className="w-full px-3 py-2 bg-white border border-gray-200 rounded-lg text-[#101828] text-sm focus:outline-none focus:border-blue-500">
                <option value="male">Male</option>
                <option value="female">Female</option>
                <option value="other">Other</option>
              </select>
            </div>
            <div>
              <label className="block text-sm text-gray-400 mb-1">Phone</label>
              <input value={form.phone} onChange={e => set('phone', e.target.value)}
                className="w-full px-3 py-2 bg-white border border-gray-200 rounded-lg text-[#101828] text-sm focus:outline-none focus:border-blue-500" />
            </div>
            <div>
              <label className="block text-sm text-gray-400 mb-1">Blood Group</label>
              <select value={form.blood_group} onChange={e => set('blood_group', e.target.value)}
                className="w-full px-3 py-2 bg-white border border-gray-200 rounded-lg text-[#101828] text-sm focus:outline-none focus:border-blue-500">
                <option value="">Select</option>
                {['A+', 'A-', 'B+', 'B-', 'O+', 'O-', 'AB+', 'AB-'].map(g => <option key={g} value={g}>{g}</option>)}
              </select>
            </div>
            <div className="col-span-2">
              <label className="block text-sm text-gray-400 mb-1">Address</label>
              <textarea value={form.address} onChange={e => set('address', e.target.value)} rows={2}
                className="w-full px-3 py-2 bg-white border border-gray-200 rounded-lg text-[#101828] text-sm focus:outline-none focus:border-blue-500" />
            </div>
            <div>
              <label className="block text-sm text-gray-400 mb-1">Emergency Contact</label>
              <input value={form.emergency_contact} onChange={e => set('emergency_contact', e.target.value)}
                className="w-full px-3 py-2 bg-white border border-gray-200 rounded-lg text-[#101828] text-sm focus:outline-none focus:border-blue-500" />
            </div>
            <div>
              <label className="block text-sm text-gray-400 mb-1">Emergency Phone</label>
              <input value={form.emergency_phone} onChange={e => set('emergency_phone', e.target.value)}
                className="w-full px-3 py-2 bg-white border border-gray-200 rounded-lg text-[#101828] text-sm focus:outline-none focus:border-blue-500" />
            </div>
          </div>
          <div className="flex justify-end gap-3 pt-2">
            <Button type="button" variant="ghost" onClick={() => setShowModal(false)}>Cancel</Button>
            <Button type="submit" disabled={loading}>{loading ? 'Saving...' : 'Create Patient'}</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

'use client';

import { useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { PageHeader } from '@/components/ui/PageHeader';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { Plus, Trash2 } from 'lucide-react';
import toast from 'react-hot-toast';

interface RxItem {
  medicine_id: string;
  medicine_name: string;
  dosage: string;
  duration: string;
}

export default function PrescriptionsPage() {
  const [prescriptions, setPrescriptions] = useState<any[]>([]);
  const [patients, setPatients] = useState<any[]>([]);
  const [doctors, setDoctors] = useState<any[]>([]);
  const [medicines, setMedicines] = useState<any[]>([]);
  const [showModal, setShowModal] = useState(false);
  const [loading, setLoading] = useState(false);
  const [form, setForm] = useState({ patient_id: '', doctor_id: '', notes: '', prescribed_date: '' });
  const [items, setItems] = useState<RxItem[]>([{ medicine_id: '', medicine_name: '', dosage: '', duration: '' }]);

  const fetchRx = () => api.get('/hospital/prescriptions').then(r => setPrescriptions(r.data || []));

  useEffect(() => {
    fetchRx();
    api.get('/hospital/patients').then(r => setPatients(r.data || []));
    api.get('/hospital/doctors').then(r => setDoctors(r.data || []));
    api.get('/hospital/pharmacy').then(r => setMedicines(r.data || []));
  }, []);

  const set = (k: string, v: string) => setForm(f => ({ ...f, [k]: v }));

  const addItem = () => setItems(i => [...i, { medicine_id: '', medicine_name: '', dosage: '', duration: '' }]);
  const removeItem = (idx: number) => setItems(i => i.filter((_, j) => j !== idx));
  const updateItem = (idx: number, k: keyof RxItem, v: string) => {
    setItems(items => items.map((item, i) => {
      if (i !== idx) return item;
      const updated = { ...item, [k]: v };
      if (k === 'medicine_id') {
        const med = medicines.find((m: any) => m.id === v);
        if (med) updated.medicine_name = med.medicine_name;
      }
      return updated;
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (items.every(i => !i.medicine_name)) { toast.error('Add at least one medicine'); return; }
    setLoading(true);
    try {
      await api.post('/hospital/prescriptions', { ...form, items });
      toast.success('Prescription created');
      setShowModal(false);
      setForm({ patient_id: '', doctor_id: '', notes: '', prescribed_date: '' });
      setItems([{ medicine_id: '', medicine_name: '', dosage: '', duration: '' }]);
      fetchRx();
    } catch { toast.error('Failed'); } finally { setLoading(false); }
  };

  const dispense = async (rxId: string) => {
    try {
      await api.put(`/hospital/prescriptions/${rxId}/dispense`);
      toast.success('Dispensed');
      fetchRx();
    } catch { toast.error('Dispense failed'); }
  };

  return (
    <div className="p-6 space-y-6">
      <PageHeader title="Prescriptions" actions={<Button onClick={() => setShowModal(true)}><Plus size={15} className="mr-1" /> New Prescription</Button>} />

      <div className="bg-white border border-gray-200 rounded-xl overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-gray-200 text-gray-400 text-xs uppercase">
              <th className="px-4 py-3 text-left">Rx #</th>
              <th className="px-4 py-3 text-left">Patient</th>
              <th className="px-4 py-3 text-left">Doctor</th>
              <th className="px-4 py-3 text-left">Date</th>
              <th className="px-4 py-3 text-left">Medicines</th>
              <th className="px-4 py-3 text-left">Status</th>
              <th className="px-4 py-3 text-left">Actions</th>
            </tr>
          </thead>
          <tbody>
            {prescriptions.length === 0 ? (
              <tr><td colSpan={7} className="px-4 py-8 text-center text-gray-500">No prescriptions yet</td></tr>
            ) : prescriptions.map((rx: any) => (
              <tr key={rx.id} className="border-b border-gray-200 hover:bg-gray-50">
                <td className="px-4 py-3 font-mono text-gray-700">{rx.prescription_number}</td>
                <td className="px-4 py-3 text-[#101828]">{rx.patient_name}</td>
                <td className="px-4 py-3 text-blue-300">{rx.doctor_name || '—'}</td>
                <td className="px-4 py-3 text-gray-400">{rx.prescribed_date}</td>
                <td className="px-4 py-3 text-gray-400">
                  {rx.items?.map((i: any) => i.medicine_name).join(', ') || '—'}
                </td>
                <td className="px-4 py-3">
                  <span className={`px-2 py-1 rounded-full text-xs font-medium ${rx.status === 'dispensed' ? 'bg-green-500/20 text-green-300' : rx.status === 'cancelled' ? 'bg-red-500/20 text-red-300' : 'bg-blue-500/20 text-blue-300'}`}>
                    {rx.status}
                  </span>
                </td>
                <td className="px-4 py-3">
                  {rx.status === 'active' && (
                    <button onClick={() => dispense(rx.id)} className="text-xs text-green-400 hover:underline">Dispense</button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <Modal open={showModal} onClose={() => setShowModal(false)} title="New Prescription">
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm text-gray-400 mb-1">Patient *</label>
              <select required value={form.patient_id} onChange={e => set('patient_id', e.target.value)} className="w-full px-3 py-2 bg-white border border-gray-200 rounded-lg text-[#101828] text-sm focus:outline-none focus:border-blue-500">
                <option value="">Select...</option>
                {patients.map((p: any) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-sm text-gray-400 mb-1">Doctor</label>
              <select value={form.doctor_id} onChange={e => set('doctor_id', e.target.value)} className="w-full px-3 py-2 bg-white border border-gray-200 rounded-lg text-[#101828] text-sm focus:outline-none focus:border-blue-500">
                <option value="">Select...</option>
                {doctors.map((d: any) => <option key={d.id} value={d.id}>{d.name}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-sm text-gray-400 mb-1">Date</label>
              <input type="date" value={form.prescribed_date} onChange={e => set('prescribed_date', e.target.value)} className="w-full px-3 py-2 bg-white border border-gray-200 rounded-lg text-[#101828] text-sm focus:outline-none focus:border-blue-500" />
            </div>
          </div>
          <div>
            <div className="flex justify-between items-center mb-2">
              <label className="text-sm text-gray-400">Medicines</label>
              <button type="button" onClick={addItem} className="text-xs text-blue-400 hover:underline">+ Add Row</button>
            </div>
            <div className="space-y-2">
              {items.map((item, idx) => (
                <div key={idx} className="grid grid-cols-5 gap-2 items-center">
                  <div className="col-span-2">
                    <select value={item.medicine_id} onChange={e => updateItem(idx, 'medicine_id', e.target.value)} className="w-full px-2 py-1.5 bg-white border border-gray-200 rounded text-[#101828] text-xs focus:outline-none focus:border-blue-500">
                      <option value="">Select medicine...</option>
                      {medicines.map((m: any) => <option key={m.id} value={m.id}>{m.medicine_name}</option>)}
                    </select>
                  </div>
                  <input placeholder="Dosage" value={item.dosage} onChange={e => updateItem(idx, 'dosage', e.target.value)} className="px-2 py-1.5 bg-white border border-gray-200 rounded text-[#101828] text-xs focus:outline-none focus:border-blue-500" />
                  <input placeholder="Duration" value={item.duration} onChange={e => updateItem(idx, 'duration', e.target.value)} className="px-2 py-1.5 bg-white border border-gray-200 rounded text-[#101828] text-xs focus:outline-none focus:border-blue-500" />
                  <button type="button" onClick={() => removeItem(idx)} className="text-red-400 hover:text-red-300 flex justify-center">
                    <Trash2 size={14} />
                  </button>
                </div>
              ))}
            </div>
          </div>
          <div>
            <label className="block text-sm text-gray-400 mb-1">Notes</label>
            <textarea value={form.notes} onChange={e => set('notes', e.target.value)} rows={2} className="w-full px-3 py-2 bg-white border border-gray-200 rounded-lg text-[#101828] text-sm focus:outline-none focus:border-blue-500" />
          </div>
          <div className="flex justify-end gap-3 pt-2">
            <Button type="button" variant="ghost" onClick={() => setShowModal(false)}>Cancel</Button>
            <Button type="submit" disabled={loading}>{loading ? 'Saving...' : 'Create Prescription'}</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

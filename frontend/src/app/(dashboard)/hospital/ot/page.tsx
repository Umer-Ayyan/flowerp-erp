'use client';

import { useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { PageHeader } from '@/components/ui/PageHeader';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { Plus } from 'lucide-react';
import toast from 'react-hot-toast';

const emptyForm = { patient_id: '', doctor_id: '', procedure_name: '', scheduled_date: '', scheduled_time: '', duration_minutes: '60', anesthesia_type: '', status: 'scheduled', pre_op_notes: '', post_op_notes: '' };

const statusColors: Record<string, string> = {
  scheduled: 'bg-blue-500/20 text-blue-300',
  completed: 'bg-green-500/20 text-green-300',
  cancelled: 'bg-red-500/20 text-red-300',
};

export default function OTSchedulePage() {
  const [ots, setOts] = useState<any[]>([]);
  const [patients, setPatients] = useState<any[]>([]);
  const [doctors, setDoctors] = useState<any[]>([]);
  const [showModal, setShowModal] = useState(false);
  const [showNotesModal, setShowNotesModal] = useState(false);
  const [activeOT, setActiveOT] = useState<any>(null);
  const [form, setForm] = useState({ ...emptyForm });
  const [loading, setLoading] = useState(false);
  const [filterDate, setFilterDate] = useState('');

  const fetchOTs = () => {
    const params: Record<string, string> = {};
    if (filterDate) params.ot_date = filterDate;
    api.get('/hospital/ot', { params }).then(r => setOts(r.data || []));
  };

  useEffect(() => {
    fetchOTs();
    api.get('/hospital/patients').then(r => setPatients(r.data || []));
    api.get('/hospital/doctors').then(r => setDoctors(r.data || []));
  }, []);
  useEffect(() => { fetchOTs(); }, [filterDate]);

  const set = (k: string, v: string) => setForm(f => ({ ...f, [k]: v }));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      await api.post('/hospital/ot', { ...form, duration_minutes: parseInt(form.duration_minutes) || 60 });
      toast.success('OT scheduled');
      setShowModal(false);
      setForm({ ...emptyForm });
      fetchOTs();
    } catch { toast.error('Failed'); } finally { setLoading(false); }
  };

  const updateStatus = async (id: string, status: string) => {
    try {
      await api.put(`/hospital/ot/${id}`, { status });
      toast.success(`Marked ${status}`);
      fetchOTs();
    } catch { toast.error('Failed'); }
  };

  const saveNotes = async () => {
    if (!activeOT) return;
    try {
      await api.put(`/hospital/ot/${activeOT.id}`, { pre_op_notes: activeOT.pre_op_notes, post_op_notes: activeOT.post_op_notes });
      toast.success('Notes saved');
      setShowNotesModal(false);
      fetchOTs();
    } catch { toast.error('Failed'); }
  };

  return (
    <div className="p-6 space-y-6">
      <PageHeader title="OT Schedule" actions={<Button onClick={() => setShowModal(true)}><Plus size={15} className="mr-1" /> New OT</Button>} />

      <div className="flex gap-3">
        <input type="date" value={filterDate} onChange={e => setFilterDate(e.target.value)} className="px-3 py-2 bg-white border border-gray-200 rounded-lg text-[#101828] text-sm focus:outline-none focus:border-blue-500" />
        <Button variant="ghost" onClick={() => setFilterDate('')}>Clear</Button>
      </div>

      <div className="bg-white border border-gray-200 rounded-xl overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-gray-200 text-gray-400 text-xs uppercase">
              <th className="px-4 py-3 text-left">OT #</th>
              <th className="px-4 py-3 text-left">Patient</th>
              <th className="px-4 py-3 text-left">Surgeon</th>
              <th className="px-4 py-3 text-left">Procedure</th>
              <th className="px-4 py-3 text-left">Date & Time</th>
              <th className="px-4 py-3 text-left">Duration</th>
              <th className="px-4 py-3 text-left">Anesthesia</th>
              <th className="px-4 py-3 text-left">Status</th>
              <th className="px-4 py-3 text-left">Actions</th>
            </tr>
          </thead>
          <tbody>
            {ots.length === 0 ? (
              <tr><td colSpan={9} className="px-4 py-8 text-center text-gray-500">No OT schedules</td></tr>
            ) : ots.map((o: any) => (
              <tr key={o.id} className="border-b border-gray-200 hover:bg-gray-50">
                <td className="px-4 py-3 font-mono text-gray-700">{o.ot_number}</td>
                <td className="px-4 py-3 text-[#101828]">{o.patient_name}</td>
                <td className="px-4 py-3 text-blue-300">{o.doctor_name}</td>
                <td className="px-4 py-3 text-gray-700">{o.procedure_name}</td>
                <td className="px-4 py-3 text-gray-400">{o.scheduled_date} {o.scheduled_time}</td>
                <td className="px-4 py-3 text-gray-400">{o.duration_minutes} min</td>
                <td className="px-4 py-3 text-gray-400">{o.anesthesia_type || '—'}</td>
                <td className="px-4 py-3">
                  <span className={`px-2 py-1 rounded-full text-xs font-medium ${statusColors[o.status] || 'bg-gray-100 text-gray-300'}`}>{o.status}</span>
                </td>
                <td className="px-4 py-3">
                  <div className="flex gap-2 text-xs">
                    {o.status === 'scheduled' && <button onClick={() => updateStatus(o.id, 'completed')} className="text-green-400 hover:underline">Complete</button>}
                    {o.status === 'scheduled' && <button onClick={() => updateStatus(o.id, 'cancelled')} className="text-red-400 hover:underline">Cancel</button>}
                    <button onClick={() => { setActiveOT({ ...o }); setShowNotesModal(true); }} className="text-gray-400 hover:underline">Notes</button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <Modal open={showModal} onClose={() => setShowModal(false)} title="Schedule OT">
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
              <label className="block text-sm text-gray-400 mb-1">Surgeon *</label>
              <select required value={form.doctor_id} onChange={e => set('doctor_id', e.target.value)} className="w-full px-3 py-2 bg-white border border-gray-200 rounded-lg text-[#101828] text-sm focus:outline-none focus:border-blue-500">
                <option value="">Select...</option>
                {doctors.filter((d: any) => d.status === 'active').map((d: any) => <option key={d.id} value={d.id}>{d.name}</option>)}
              </select>
            </div>
            <div className="col-span-2">
              <label className="block text-sm text-gray-400 mb-1">Procedure *</label>
              <input required value={form.procedure_name} onChange={e => set('procedure_name', e.target.value)} className="w-full px-3 py-2 bg-white border border-gray-200 rounded-lg text-[#101828] text-sm focus:outline-none focus:border-blue-500" />
            </div>
            <div>
              <label className="block text-sm text-gray-400 mb-1">Date *</label>
              <input type="date" required value={form.scheduled_date} onChange={e => set('scheduled_date', e.target.value)} className="w-full px-3 py-2 bg-white border border-gray-200 rounded-lg text-[#101828] text-sm focus:outline-none focus:border-blue-500" />
            </div>
            <div>
              <label className="block text-sm text-gray-400 mb-1">Time</label>
              <input type="time" value={form.scheduled_time} onChange={e => set('scheduled_time', e.target.value)} className="w-full px-3 py-2 bg-white border border-gray-200 rounded-lg text-[#101828] text-sm focus:outline-none focus:border-blue-500" />
            </div>
            <div>
              <label className="block text-sm text-gray-400 mb-1">Duration (min)</label>
              <input type="number" value={form.duration_minutes} onChange={e => set('duration_minutes', e.target.value)} className="w-full px-3 py-2 bg-white border border-gray-200 rounded-lg text-[#101828] text-sm focus:outline-none focus:border-blue-500" />
            </div>
            <div>
              <label className="block text-sm text-gray-400 mb-1">Anesthesia Type</label>
              <input placeholder="General, Local, Spinal..." value={form.anesthesia_type} onChange={e => set('anesthesia_type', e.target.value)} className="w-full px-3 py-2 bg-white border border-gray-200 rounded-lg text-[#101828] text-sm focus:outline-none focus:border-blue-500" />
            </div>
          </div>
          <div>
            <label className="block text-sm text-gray-400 mb-1">Pre-op Notes</label>
            <textarea value={form.pre_op_notes} onChange={e => set('pre_op_notes', e.target.value)} rows={2} className="w-full px-3 py-2 bg-white border border-gray-200 rounded-lg text-[#101828] text-sm focus:outline-none focus:border-blue-500" />
          </div>
          <div className="flex justify-end gap-3 pt-2">
            <Button type="button" variant="ghost" onClick={() => setShowModal(false)}>Cancel</Button>
            <Button type="submit" disabled={loading}>{loading ? 'Saving...' : 'Schedule OT'}</Button>
          </div>
        </form>
      </Modal>

      <Modal open={showNotesModal} onClose={() => setShowNotesModal(false)} title={`OT Notes — ${activeOT?.ot_number}`}>
        {activeOT && (
          <div className="space-y-4">
            <div>
              <label className="block text-sm text-gray-400 mb-1">Pre-op Notes</label>
              <textarea value={activeOT.pre_op_notes || ''} onChange={e => setActiveOT((o: any) => ({ ...o, pre_op_notes: e.target.value }))} rows={3} className="w-full px-3 py-2 bg-white border border-gray-200 rounded-lg text-[#101828] text-sm focus:outline-none focus:border-blue-500" />
            </div>
            <div>
              <label className="block text-sm text-gray-400 mb-1">Post-op Notes</label>
              <textarea value={activeOT.post_op_notes || ''} onChange={e => setActiveOT((o: any) => ({ ...o, post_op_notes: e.target.value }))} rows={3} className="w-full px-3 py-2 bg-white border border-gray-200 rounded-lg text-[#101828] text-sm focus:outline-none focus:border-blue-500" />
            </div>
            <div className="flex justify-end gap-3">
              <Button variant="ghost" onClick={() => setShowNotesModal(false)}>Cancel</Button>
              <Button onClick={saveNotes}>Save Notes</Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}

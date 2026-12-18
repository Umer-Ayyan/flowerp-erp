'use client';

import { useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { PageHeader } from '@/components/ui/PageHeader';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { Plus, Calendar } from 'lucide-react';
import toast from 'react-hot-toast';

const statusColors: Record<string, string> = {
  scheduled: 'bg-blue-500/20 text-blue-300',
  confirmed: 'bg-green-500/20 text-green-300',
  completed: 'bg-gray-600/40 text-gray-700',
  cancelled: 'bg-red-500/20 text-red-300',
  no_show: 'bg-orange-500/20 text-orange-300',
};

const emptyForm = { patient_id: '', doctor_id: '', appointment_date: '', appointment_time: '', type: 'opd', notes: '', fee: '' };

export default function AppointmentsPage() {
  const [appointments, setAppointments] = useState<any[]>([]);
  const [patients, setPatients] = useState<any[]>([]);
  const [doctors, setDoctors] = useState<any[]>([]);
  const [showModal, setShowModal] = useState(false);
  const [form, setForm] = useState({ ...emptyForm });
  const [loading, setLoading] = useState(false);
  const [filterDate, setFilterDate] = useState('');
  const [filterDoctor, setFilterDoctor] = useState('');

  const fetchAppts = () => {
    const params: Record<string, string> = {};
    if (filterDate) params.appt_date = filterDate;
    if (filterDoctor) params.doctor_id = filterDoctor;
    api.get('/hospital/appointments', { params }).then(r => setAppointments(r.data || []));
  };

  useEffect(() => {
    fetchAppts();
    api.get('/hospital/patients').then(r => setPatients(r.data || []));
    api.get('/hospital/doctors').then(r => setDoctors(r.data || []));
  }, []);

  useEffect(() => { fetchAppts(); }, [filterDate, filterDoctor]);

  const set = (k: string, v: string) => setForm(f => ({ ...f, [k]: v }));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      await api.post('/hospital/appointments', { ...form, fee: parseFloat(form.fee) || 0 });
      toast.success('Appointment created');
      setShowModal(false);
      setForm({ ...emptyForm });
      fetchAppts();
    } catch {
      toast.error('Failed to create appointment');
    } finally {
      setLoading(false);
    }
  };

  const updateStatus = async (id: string, status: string) => {
    try {
      await api.put(`/hospital/appointments/${id}`, { status });
      toast.success(`Marked ${status}`);
      fetchAppts();
    } catch { toast.error('Update failed'); }
  };

  return (
    <div className="p-6 space-y-6">
      <PageHeader
        title="Appointments"
        actions={<Button onClick={() => setShowModal(true)}><Plus size={15} className="mr-1" /> New Appointment</Button>}
      />

      {/* Filters */}
      <div className="flex gap-3 flex-wrap">
        <input type="date" value={filterDate} onChange={e => setFilterDate(e.target.value)}
          className="px-3 py-2 bg-white border border-gray-200 rounded-lg text-[#101828] text-sm focus:outline-none focus:border-blue-500" />
        <select value={filterDoctor} onChange={e => setFilterDoctor(e.target.value)}
          className="px-3 py-2 bg-white border border-gray-200 rounded-lg text-[#101828] text-sm focus:outline-none focus:border-blue-500">
          <option value="">All Doctors</option>
          {doctors.map((d: any) => <option key={d.id} value={d.id}>{d.name}</option>)}
        </select>
        <Button variant="ghost" onClick={() => { setFilterDate(''); setFilterDoctor(''); }}>Clear</Button>
      </div>

      <div className="bg-white border border-gray-200 rounded-xl overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-gray-200 text-gray-400 text-xs uppercase">
              <th className="px-4 py-3 text-left">Appt #</th>
              <th className="px-4 py-3 text-left">Patient</th>
              <th className="px-4 py-3 text-left">Doctor</th>
              <th className="px-4 py-3 text-left">Date</th>
              <th className="px-4 py-3 text-left">Time</th>
              <th className="px-4 py-3 text-left">Type</th>
              <th className="px-4 py-3 text-left">Fee</th>
              <th className="px-4 py-3 text-left">Status</th>
              <th className="px-4 py-3 text-left">Actions</th>
            </tr>
          </thead>
          <tbody>
            {appointments.length === 0 ? (
              <tr><td colSpan={9} className="px-4 py-8 text-center text-gray-500">No appointments</td></tr>
            ) : appointments.map((a: any) => (
              <tr key={a.id} className="border-b border-gray-200 hover:bg-gray-50">
                <td className="px-4 py-3 font-mono text-gray-700">{a.appointment_number}</td>
                <td className="px-4 py-3 text-[#101828]">{a.patient_name}</td>
                <td className="px-4 py-3 text-blue-300">{a.doctor_name}</td>
                <td className="px-4 py-3 text-gray-400">{a.appointment_date}</td>
                <td className="px-4 py-3 text-gray-400">{a.appointment_time || '—'}</td>
                <td className="px-4 py-3 text-gray-400 capitalize">{a.type}</td>
                <td className="px-4 py-3 text-gray-700">PKR {a.fee?.toLocaleString() || 0}</td>
                <td className="px-4 py-3">
                  <span className={`px-2 py-1 rounded-full text-xs font-medium ${statusColors[a.status] || 'bg-gray-100 text-gray-300'}`}>
                    {a.status?.replace('_', ' ')}
                  </span>
                </td>
                <td className="px-4 py-3">
                  <div className="flex gap-2 text-xs flex-wrap">
                    {a.status === 'scheduled' && <button onClick={() => updateStatus(a.id, 'confirmed')} className="text-green-400 hover:underline">Confirm</button>}
                    {(a.status === 'scheduled' || a.status === 'confirmed') && <button onClick={() => updateStatus(a.id, 'completed')} className="text-gray-700 hover:underline">Complete</button>}
                    {a.status !== 'cancelled' && a.status !== 'completed' && <button onClick={() => updateStatus(a.id, 'cancelled')} className="text-red-400 hover:underline">Cancel</button>}
                    {a.status !== 'no_show' && a.status !== 'completed' && a.status !== 'cancelled' && <button onClick={() => updateStatus(a.id, 'no_show')} className="text-orange-400 hover:underline">No Show</button>}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <Modal open={showModal} onClose={() => setShowModal(false)} title="New Appointment">
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm text-gray-400 mb-1">Patient *</label>
            <select required value={form.patient_id} onChange={e => set('patient_id', e.target.value)} className="w-full px-3 py-2 bg-white border border-gray-200 rounded-lg text-[#101828] text-sm focus:outline-none focus:border-blue-500">
              <option value="">Select patient...</option>
              {patients.map((p: any) => <option key={p.id} value={p.id}>{p.name} ({p.patient_number})</option>)}
            </select>
          </div>
          <div>
            <label className="block text-sm text-gray-400 mb-1">Doctor *</label>
            <select required value={form.doctor_id} onChange={e => {
              const doc = doctors.find((d: any) => d.id === e.target.value);
              set('doctor_id', e.target.value);
              if (doc) set('fee', String(doc.consultation_fee));
            }} className="w-full px-3 py-2 bg-white border border-gray-200 rounded-lg text-[#101828] text-sm focus:outline-none focus:border-blue-500">
              <option value="">Select doctor...</option>
              {doctors.filter((d: any) => d.status === 'active').map((d: any) => <option key={d.id} value={d.id}>{d.name} — {d.specialization}</option>)}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm text-gray-400 mb-1">Date *</label>
              <input type="date" required value={form.appointment_date} onChange={e => set('appointment_date', e.target.value)} className="w-full px-3 py-2 bg-white border border-gray-200 rounded-lg text-[#101828] text-sm focus:outline-none focus:border-blue-500" />
            </div>
            <div>
              <label className="block text-sm text-gray-400 mb-1">Time</label>
              <input type="time" value={form.appointment_time} onChange={e => set('appointment_time', e.target.value)} className="w-full px-3 py-2 bg-white border border-gray-200 rounded-lg text-[#101828] text-sm focus:outline-none focus:border-blue-500" />
            </div>
            <div>
              <label className="block text-sm text-gray-400 mb-1">Type</label>
              <select value={form.type} onChange={e => set('type', e.target.value)} className="w-full px-3 py-2 bg-white border border-gray-200 rounded-lg text-[#101828] text-sm focus:outline-none focus:border-blue-500">
                <option value="opd">OPD</option>
                <option value="followup">Follow-up</option>
                <option value="procedure">Procedure</option>
              </select>
            </div>
            <div>
              <label className="block text-sm text-gray-400 mb-1">Fee (PKR)</label>
              <input type="number" value={form.fee} onChange={e => set('fee', e.target.value)} className="w-full px-3 py-2 bg-white border border-gray-200 rounded-lg text-[#101828] text-sm focus:outline-none focus:border-blue-500" />
            </div>
          </div>
          <div>
            <label className="block text-sm text-gray-400 mb-1">Notes</label>
            <textarea value={form.notes} onChange={e => set('notes', e.target.value)} rows={2} className="w-full px-3 py-2 bg-white border border-gray-200 rounded-lg text-[#101828] text-sm focus:outline-none focus:border-blue-500" />
          </div>
          <div className="flex justify-end gap-3 pt-2">
            <Button type="button" variant="ghost" onClick={() => setShowModal(false)}>Cancel</Button>
            <Button type="submit" disabled={loading}>{loading ? 'Saving...' : 'Book Appointment'}</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

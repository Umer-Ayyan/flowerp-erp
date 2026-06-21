'use client';

import { useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { PageHeader } from '@/components/ui/PageHeader';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { Plus, TrendingUp, TrendingDown, Minus } from 'lucide-react';
import toast from 'react-hot-toast';

const emptyForm = { patient_id: '', blood_pressure: '', pulse: '', temperature: '', oxygen_saturation: '', weight: '', height: '', notes: '' };

export default function VitalsPage() {
  const [vitals, setVitals] = useState<any[]>([]);
  const [patients, setPatients] = useState<any[]>([]);
  const [selectedPatient, setSelectedPatient] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [form, setForm] = useState({ ...emptyForm });
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    api.get('/hospital/patients').then(r => setPatients(r.data || []));
  }, []);

  const fetchVitals = (patientId: string) => {
    if (!patientId) { setVitals([]); return; }
    api.get(`/hospital/vitals/${patientId}`).then(r => setVitals(r.data || []));
  };

  const set = (k: string, v: string) => setForm(f => ({ ...f, [k]: v }));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      await api.post('/hospital/vitals', { ...form, pulse: form.pulse ? parseInt(form.pulse) : null, temperature: form.temperature ? parseFloat(form.temperature) : null, oxygen_saturation: form.oxygen_saturation ? parseFloat(form.oxygen_saturation) : null, weight: form.weight ? parseFloat(form.weight) : null, height: form.height ? parseFloat(form.height) : null });
      toast.success('Vitals recorded');
      setShowModal(false);
      setForm({ ...emptyForm });
      if (selectedPatient) fetchVitals(selectedPatient);
    } catch { toast.error('Failed'); } finally { setLoading(false); }
  };

  const trend = (curr: number | null, prev: number | null) => {
    if (curr == null || prev == null) return <Minus size={12} className="text-gray-500" />;
    if (curr > prev) return <TrendingUp size={12} className="text-red-400" />;
    if (curr < prev) return <TrendingDown size={12} className="text-green-400" />;
    return <Minus size={12} className="text-gray-500" />;
  };

  return (
    <div className="p-6 space-y-6">
      <PageHeader title="Vitals Monitoring" actions={<Button onClick={() => setShowModal(true)}><Plus size={15} className="mr-1" /> Record Vitals</Button>} />

      {/* Patient Selector */}
      <div className="flex gap-3">
        <select value={selectedPatient} onChange={e => { setSelectedPatient(e.target.value); fetchVitals(e.target.value); }}
          className="px-3 py-2 bg-gray-900/50 border border-white/10 rounded-lg text-white text-sm focus:outline-none focus:border-blue-500 min-w-64">
          <option value="">Search patient...</option>
          {patients.map((p: any) => <option key={p.id} value={p.id}>{p.name} ({p.patient_number})</option>)}
        </select>
      </div>

      {vitals.length > 0 && (
        <div className="bg-gray-900/50 border border-white/10 rounded-xl overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-white/10 text-gray-400 text-xs uppercase">
                <th className="px-4 py-3 text-left">Date/Time</th>
                <th className="px-4 py-3 text-left">BP</th>
                <th className="px-4 py-3 text-left">Pulse (bpm)</th>
                <th className="px-4 py-3 text-left">Temp (°C)</th>
                <th className="px-4 py-3 text-left">SpO2 (%)</th>
                <th className="px-4 py-3 text-left">Weight (kg)</th>
                <th className="px-4 py-3 text-left">Notes</th>
              </tr>
            </thead>
            <tbody>
              {vitals.map((v: any, idx: number) => {
                const prev = vitals[idx + 1];
                return (
                  <tr key={v.id} className="border-b border-white/5 hover:bg-white/5">
                    <td className="px-4 py-3 text-gray-400 text-xs">{v.recorded_at ? new Date(v.recorded_at).toLocaleString() : '—'}</td>
                    <td className="px-4 py-3 text-white font-mono">{v.blood_pressure || '—'}</td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-1 text-gray-300">{v.pulse || '—'} {trend(v.pulse, prev?.pulse)}</div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-1 text-gray-300">{v.temperature || '—'} {trend(v.temperature, prev?.temperature)}</div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-1">
                        <span className={v.oxygen_saturation && v.oxygen_saturation < 95 ? 'text-red-400' : 'text-gray-300'}>{v.oxygen_saturation || '—'}</span>
                        {trend(v.oxygen_saturation, prev?.oxygen_saturation)}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-gray-300">{v.weight || '—'}</td>
                    <td className="px-4 py-3 text-gray-400 text-xs">{v.notes || '—'}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {selectedPatient && vitals.length === 0 && (
        <div className="bg-gray-900/50 border border-white/10 rounded-xl p-8 text-center text-gray-500">No vitals recorded for this patient</div>
      )}

      <Modal open={showModal} onClose={() => setShowModal(false)} title="Record Vitals">
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm text-gray-400 mb-1">Patient *</label>
            <select required value={form.patient_id} onChange={e => set('patient_id', e.target.value)} className="w-full px-3 py-2 bg-gray-800 border border-white/10 rounded-lg text-white text-sm focus:outline-none focus:border-blue-500">
              <option value="">Select patient...</option>
              {patients.map((p: any) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm text-gray-400 mb-1">Blood Pressure</label>
              <input placeholder="120/80" value={form.blood_pressure} onChange={e => set('blood_pressure', e.target.value)} className="w-full px-3 py-2 bg-gray-800 border border-white/10 rounded-lg text-white text-sm focus:outline-none focus:border-blue-500" />
            </div>
            <div>
              <label className="block text-sm text-gray-400 mb-1">Pulse (bpm)</label>
              <input type="number" placeholder="72" value={form.pulse} onChange={e => set('pulse', e.target.value)} className="w-full px-3 py-2 bg-gray-800 border border-white/10 rounded-lg text-white text-sm focus:outline-none focus:border-blue-500" />
            </div>
            <div>
              <label className="block text-sm text-gray-400 mb-1">Temperature (°C)</label>
              <input type="number" step="0.1" placeholder="37.0" value={form.temperature} onChange={e => set('temperature', e.target.value)} className="w-full px-3 py-2 bg-gray-800 border border-white/10 rounded-lg text-white text-sm focus:outline-none focus:border-blue-500" />
            </div>
            <div>
              <label className="block text-sm text-gray-400 mb-1">SpO2 (%)</label>
              <input type="number" step="0.1" placeholder="98" value={form.oxygen_saturation} onChange={e => set('oxygen_saturation', e.target.value)} className="w-full px-3 py-2 bg-gray-800 border border-white/10 rounded-lg text-white text-sm focus:outline-none focus:border-blue-500" />
            </div>
            <div>
              <label className="block text-sm text-gray-400 mb-1">Weight (kg)</label>
              <input type="number" step="0.1" value={form.weight} onChange={e => set('weight', e.target.value)} className="w-full px-3 py-2 bg-gray-800 border border-white/10 rounded-lg text-white text-sm focus:outline-none focus:border-blue-500" />
            </div>
            <div>
              <label className="block text-sm text-gray-400 mb-1">Height (cm)</label>
              <input type="number" step="0.1" value={form.height} onChange={e => set('height', e.target.value)} className="w-full px-3 py-2 bg-gray-800 border border-white/10 rounded-lg text-white text-sm focus:outline-none focus:border-blue-500" />
            </div>
          </div>
          <div>
            <label className="block text-sm text-gray-400 mb-1">Notes</label>
            <textarea value={form.notes} onChange={e => set('notes', e.target.value)} rows={2} className="w-full px-3 py-2 bg-gray-800 border border-white/10 rounded-lg text-white text-sm focus:outline-none focus:border-blue-500" />
          </div>
          <div className="flex justify-end gap-3 pt-2">
            <Button type="button" variant="ghost" onClick={() => setShowModal(false)}>Cancel</Button>
            <Button type="submit" disabled={loading}>{loading ? 'Saving...' : 'Record Vitals'}</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

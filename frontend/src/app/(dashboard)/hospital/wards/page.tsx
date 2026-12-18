'use client';

import { useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { PageHeader } from '@/components/ui/PageHeader';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { Plus, BedDouble } from 'lucide-react';
import toast from 'react-hot-toast';

export default function WardsPage() {
  const [wards, setWards] = useState<any[]>([]);
  const [beds, setBeds] = useState<any[]>([]);
  const [patients, setPatients] = useState<any[]>([]);
  const [selectedWard, setSelectedWard] = useState<any>(null);
  const [showWardModal, setShowWardModal] = useState(false);
  const [showAssignModal, setShowAssignModal] = useState(false);
  const [selectedBed, setSelectedBed] = useState<any>(null);
  const [assignPatientId, setAssignPatientId] = useState('');
  const [wardForm, setWardForm] = useState({ name: '', ward_type: 'general', total_beds: '', daily_rate: '' });
  const [loading, setLoading] = useState(false);

  const fetchWards = () => api.get('/hospital/wards').then(r => setWards(r.data || []));
  const fetchBeds = (wardId: string) => api.get('/hospital/beds', { params: { ward_id: wardId } }).then(r => setBeds(r.data || []));

  useEffect(() => {
    fetchWards();
    api.get('/hospital/patients').then(r => setPatients(r.data || []));
  }, []);

  const selectWard = (w: any) => {
    setSelectedWard(w);
    fetchBeds(w.id);
  };

  const createWard = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      await api.post('/hospital/wards', { ...wardForm, total_beds: parseInt(wardForm.total_beds) || 0, daily_rate: parseFloat(wardForm.daily_rate) || 0 });
      toast.success('Ward created');
      setShowWardModal(false);
      fetchWards();
    } catch { toast.error('Failed'); } finally { setLoading(false); }
  };

  const assignBed = async () => {
    if (!selectedBed || !assignPatientId) return;
    try {
      await api.post(`/hospital/beds/${selectedBed.id}/assign`, { patient_id: assignPatientId });
      toast.success('Bed assigned');
      setShowAssignModal(false);
      if (selectedWard) fetchBeds(selectedWard.id);
    } catch { toast.error('Failed to assign bed'); }
  };

  const releaseBed = async (bedId: string) => {
    try {
      await api.post(`/hospital/beds/${bedId}/release`);
      toast.success('Bed released');
      if (selectedWard) fetchBeds(selectedWard.id);
    } catch { toast.error('Failed'); }
  };

  const wardTypeColors: Record<string, string> = {
    general: 'text-blue-300', icu: 'text-red-300', private: 'text-purple-300', maternity: 'text-pink-300', 'semi-private': 'text-yellow-300',
  };

  return (
    <div className="p-6 space-y-6">
      <PageHeader
        title="Wards & Beds"
        actions={<Button onClick={() => setShowWardModal(true)}><Plus size={15} className="mr-1" /> Add Ward</Button>}
      />

      {/* Ward Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
        {wards.map((w: any) => (
          <div key={w.id} onClick={() => selectWard(w)}
            className={`bg-white border rounded-xl p-5 cursor-pointer hover:border-blue-500/50 transition-colors ${selectedWard?.id === w.id ? 'border-blue-500' : 'border-gray-200'}`}>
            <div className="flex items-center gap-2 mb-3">
              <BedDouble size={18} className={wardTypeColors[w.ward_type] || 'text-gray-400'} />
              <span className="font-semibold text-[#101828]">{w.name}</span>
            </div>
            <div className="text-xs text-gray-400 capitalize mb-3">{w.ward_type?.replace('_', ' ')}</div>
            <div className="flex justify-between text-sm">
              <span className="text-green-400">{w.available_beds} Available</span>
              <span className="text-red-400">{w.occupied_beds} Occupied</span>
            </div>
            <div className="mt-2 bg-white rounded-full h-1.5">
              <div className="bg-red-500 h-1.5 rounded-full" style={{ width: w.total_beds > 0 ? `${(w.occupied_beds / w.total_beds) * 100}%` : '0%' }} />
            </div>
            <div className="text-xs text-gray-500 mt-1">PKR {w.daily_rate?.toLocaleString()}/day</div>
          </div>
        ))}
      </div>

      {/* Bed Grid */}
      {selectedWard && (
        <div className="bg-white border border-gray-200 rounded-xl p-5">
          <div className="flex justify-between items-center mb-4">
            <h3 className="font-semibold text-[#101828]">{selectedWard.name} — Bed Layout</h3>
            <button onClick={() => { setSelectedWard(null); setBeds([]); }} className="text-xs text-gray-400 hover:text-[#101828]">Close</button>
          </div>
          <div className="grid grid-cols-4 sm:grid-cols-6 lg:grid-cols-8 gap-3">
            {beds.map((b: any) => (
              <div key={b.id} className={`rounded-lg p-3 border text-center ${b.status === 'available' ? 'bg-green-900/30 border-green-500/30' : b.status === 'occupied' ? 'bg-red-900/30 border-red-500/30' : 'bg-white border-gray-600'}`}>
                <div className="text-xs font-bold text-[#101828]">{b.bed_number}</div>
                {b.status === 'occupied' && <div className="text-xs text-red-300 mt-1 truncate">{b.patient_name}</div>}
                {b.status === 'available' && (
                  <button onClick={() => { setSelectedBed(b); setAssignPatientId(''); setShowAssignModal(true); }} className="text-xs text-green-400 mt-1 hover:underline">Assign</button>
                )}
                {b.status === 'occupied' && (
                  <button onClick={() => releaseBed(b.id)} className="text-xs text-yellow-400 mt-1 hover:underline">Release</button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Ward Modal */}
      <Modal open={showWardModal} onClose={() => setShowWardModal(false)} title="Add Ward">
        <form onSubmit={createWard} className="space-y-4">
          <div>
            <label className="block text-sm text-gray-400 mb-1">Ward Name *</label>
            <input required value={wardForm.name} onChange={e => setWardForm(f => ({ ...f, name: e.target.value }))} className="w-full px-3 py-2 bg-white border border-gray-200 rounded-lg text-[#101828] text-sm focus:outline-none focus:border-blue-500" />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm text-gray-400 mb-1">Ward Type</label>
              <select value={wardForm.ward_type} onChange={e => setWardForm(f => ({ ...f, ward_type: e.target.value }))} className="w-full px-3 py-2 bg-white border border-gray-200 rounded-lg text-[#101828] text-sm focus:outline-none focus:border-blue-500">
                <option value="general">General</option>
                <option value="icu">ICU</option>
                <option value="private">Private</option>
                <option value="semi-private">Semi-Private</option>
                <option value="maternity">Maternity</option>
              </select>
            </div>
            <div>
              <label className="block text-sm text-gray-400 mb-1">Total Beds</label>
              <input type="number" value={wardForm.total_beds} onChange={e => setWardForm(f => ({ ...f, total_beds: e.target.value }))} className="w-full px-3 py-2 bg-white border border-gray-200 rounded-lg text-[#101828] text-sm focus:outline-none focus:border-blue-500" />
            </div>
            <div>
              <label className="block text-sm text-gray-400 mb-1">Daily Rate (PKR)</label>
              <input type="number" value={wardForm.daily_rate} onChange={e => setWardForm(f => ({ ...f, daily_rate: e.target.value }))} className="w-full px-3 py-2 bg-white border border-gray-200 rounded-lg text-[#101828] text-sm focus:outline-none focus:border-blue-500" />
            </div>
          </div>
          <div className="flex justify-end gap-3 pt-2">
            <Button type="button" variant="ghost" onClick={() => setShowWardModal(false)}>Cancel</Button>
            <Button type="submit" disabled={loading}>{loading ? 'Saving...' : 'Create Ward'}</Button>
          </div>
        </form>
      </Modal>

      {/* Assign Bed Modal */}
      <Modal open={showAssignModal} onClose={() => setShowAssignModal(false)} title={`Assign Bed ${selectedBed?.bed_number}`}>
        <div className="space-y-4">
          <div>
            <label className="block text-sm text-gray-400 mb-1">Select Patient</label>
            <select value={assignPatientId} onChange={e => setAssignPatientId(e.target.value)} className="w-full px-3 py-2 bg-white border border-gray-200 rounded-lg text-[#101828] text-sm focus:outline-none focus:border-blue-500">
              <option value="">Select patient...</option>
              {patients.map((p: any) => <option key={p.id} value={p.id}>{p.name} ({p.patient_number})</option>)}
            </select>
          </div>
          <div className="flex justify-end gap-3">
            <Button variant="ghost" onClick={() => setShowAssignModal(false)}>Cancel</Button>
            <Button onClick={assignBed} disabled={!assignPatientId}>Assign Bed</Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}

'use client';

import { useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { PageHeader } from '@/components/ui/PageHeader';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { Plus, AlertTriangle } from 'lucide-react';
import toast from 'react-hot-toast';

const emptyForm = {
  medicine_name: '', generic_name: '', category: '', unit: 'tablet',
  stock_qty: '', reorder_level: '10', unit_price: '', expiry_date: '',
  batch_number: '', manufacturer: '',
};

type TabType = 'all' | 'low_stock' | 'expiring';

export default function PharmacyPage() {
  const [medicines, setMedicines] = useState<any[]>([]);
  const [tab, setTab] = useState<TabType>('all');
  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState<any>(null);
  const [form, setForm] = useState({ ...emptyForm });
  const [loading, setLoading] = useState(false);

  const fetchMeds = () => {
    const endpoint = tab === 'low_stock' ? '/hospital/pharmacy/low-stock' : tab === 'expiring' ? '/hospital/pharmacy/expiring' : '/hospital/pharmacy';
    api.get(endpoint).then(r => setMedicines(r.data || []));
  };
  useEffect(() => { fetchMeds(); }, [tab]);

  const openAdd = () => { setEditing(null); setForm({ ...emptyForm }); setShowModal(true); };
  const openEdit = (m: any) => {
    setEditing(m);
    setForm({ medicine_name: m.medicine_name, generic_name: m.generic_name || '', category: m.category || '', unit: m.unit || 'tablet', stock_qty: String(m.stock_qty), reorder_level: String(m.reorder_level), unit_price: String(m.unit_price), expiry_date: m.expiry_date || '', batch_number: m.batch_number || '', manufacturer: m.manufacturer || '' });
    setShowModal(true);
  };

  const set = (k: string, v: string) => setForm(f => ({ ...f, [k]: v }));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const payload = { ...form, stock_qty: parseFloat(form.stock_qty) || 0, reorder_level: parseFloat(form.reorder_level) || 10, unit_price: parseFloat(form.unit_price) || 0 };
      if (editing) {
        await api.put(`/hospital/pharmacy/${editing.id}`, payload);
        toast.success('Updated');
      } else {
        await api.post('/hospital/pharmacy', payload);
        toast.success('Medicine added');
      }
      setShowModal(false);
      fetchMeds();
    } catch { toast.error('Failed'); } finally { setLoading(false); }
  };

  return (
    <div className="p-6 space-y-6">
      <PageHeader title="Pharmacy" actions={<Button onClick={openAdd}><Plus size={15} className="mr-1" /> Add Medicine</Button>} />

      {/* Tabs */}
      <div className="flex gap-2">
        {(['all', 'low_stock', 'expiring'] as TabType[]).map(t => (
          <button key={t} onClick={() => setTab(t)}
            className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${tab === t ? 'bg-blue-600 text-white' : 'bg-white text-gray-400 hover:text-[#101828]'}`}>
            {t === 'all' ? 'All Medicines' : t === 'low_stock' ? '⚠ Low Stock' : ' Expiring Soon'}
          </button>
        ))}
      </div>

      <div className="bg-white border border-gray-200 rounded-xl overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-gray-200 text-gray-400 text-xs uppercase">
              <th className="px-4 py-3 text-left">Medicine</th>
              <th className="px-4 py-3 text-left">Generic</th>
              <th className="px-4 py-3 text-left">Category</th>
              <th className="px-4 py-3 text-left">Unit</th>
              <th className="px-4 py-3 text-left">Stock</th>
              <th className="px-4 py-3 text-left">Reorder</th>
              <th className="px-4 py-3 text-left">Price</th>
              <th className="px-4 py-3 text-left">Expiry</th>
              <th className="px-4 py-3 text-left">Actions</th>
            </tr>
          </thead>
          <tbody>
            {medicines.length === 0 ? (
              <tr><td colSpan={9} className="px-4 py-8 text-center text-gray-500">No medicines found</td></tr>
            ) : medicines.map((m: any) => (
              <tr key={m.id} className={`border-b border-gray-200 hover:bg-gray-50 ${m.is_expired ? 'bg-red-900/10' : m.low_stock ? 'bg-orange-900/10' : ''}`}>
                <td className="px-4 py-3 text-[#101828] font-medium">
                  {m.medicine_name}
                  {m.is_expired && <span className="ml-2 text-xs bg-red-500/20 text-red-300 px-1 py-0.5 rounded">Expired</span>}
                  {m.is_expiring_soon && <span className="ml-2 text-xs bg-orange-500/20 text-orange-300 px-1 py-0.5 rounded">Expiring</span>}
                </td>
                <td className="px-4 py-3 text-gray-400">{m.generic_name || '—'}</td>
                <td className="px-4 py-3 text-gray-400">{m.category || '—'}</td>
                <td className="px-4 py-3 text-gray-400">{m.unit}</td>
                <td className="px-4 py-3">
                  <span className={m.low_stock ? 'text-orange-400 font-medium' : 'text-gray-700'}>{m.stock_qty}</span>
                </td>
                <td className="px-4 py-3 text-gray-400">{m.reorder_level}</td>
                <td className="px-4 py-3 text-gray-700">PKR {m.unit_price?.toLocaleString()}</td>
                <td className="px-4 py-3 text-gray-400">{m.expiry_date || '—'}</td>
                <td className="px-4 py-3">
                  <button onClick={() => openEdit(m)} className="text-xs text-blue-400 hover:underline">Edit</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <Modal open={showModal} onClose={() => setShowModal(false)} title={editing ? 'Edit Medicine' : 'Add Medicine'}>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div className="col-span-2">
              <label className="block text-sm text-gray-400 mb-1">Medicine Name *</label>
              <input required value={form.medicine_name} onChange={e => set('medicine_name', e.target.value)} className="w-full px-3 py-2 bg-white border border-gray-200 rounded-lg text-[#101828] text-sm focus:outline-none focus:border-blue-500" />
            </div>
            <div>
              <label className="block text-sm text-gray-400 mb-1">Generic Name</label>
              <input value={form.generic_name} onChange={e => set('generic_name', e.target.value)} className="w-full px-3 py-2 bg-white border border-gray-200 rounded-lg text-[#101828] text-sm focus:outline-none focus:border-blue-500" />
            </div>
            <div>
              <label className="block text-sm text-gray-400 mb-1">Category</label>
              <input value={form.category} onChange={e => set('category', e.target.value)} placeholder="Antibiotic, Painkiller..." className="w-full px-3 py-2 bg-white border border-gray-200 rounded-lg text-[#101828] text-sm focus:outline-none focus:border-blue-500" />
            </div>
            <div>
              <label className="block text-sm text-gray-400 mb-1">Unit</label>
              <select value={form.unit} onChange={e => set('unit', e.target.value)} className="w-full px-3 py-2 bg-white border border-gray-200 rounded-lg text-[#101828] text-sm focus:outline-none focus:border-blue-500">
                <option value="tablet">Tablet</option>
                <option value="capsule">Capsule</option>
                <option value="syrup">Syrup</option>
                <option value="injection">Injection</option>
                <option value="vial">Vial</option>
                <option value="sachet">Sachet</option>
              </select>
            </div>
            <div>
              <label className="block text-sm text-gray-400 mb-1">Stock Qty</label>
              <input type="number" value={form.stock_qty} onChange={e => set('stock_qty', e.target.value)} className="w-full px-3 py-2 bg-white border border-gray-200 rounded-lg text-[#101828] text-sm focus:outline-none focus:border-blue-500" />
            </div>
            <div>
              <label className="block text-sm text-gray-400 mb-1">Reorder Level</label>
              <input type="number" value={form.reorder_level} onChange={e => set('reorder_level', e.target.value)} className="w-full px-3 py-2 bg-white border border-gray-200 rounded-lg text-[#101828] text-sm focus:outline-none focus:border-blue-500" />
            </div>
            <div>
              <label className="block text-sm text-gray-400 mb-1">Unit Price (PKR)</label>
              <input type="number" value={form.unit_price} onChange={e => set('unit_price', e.target.value)} className="w-full px-3 py-2 bg-white border border-gray-200 rounded-lg text-[#101828] text-sm focus:outline-none focus:border-blue-500" />
            </div>
            <div>
              <label className="block text-sm text-gray-400 mb-1">Expiry Date</label>
              <input type="date" value={form.expiry_date} onChange={e => set('expiry_date', e.target.value)} className="w-full px-3 py-2 bg-white border border-gray-200 rounded-lg text-[#101828] text-sm focus:outline-none focus:border-blue-500" />
            </div>
            <div>
              <label className="block text-sm text-gray-400 mb-1">Batch Number</label>
              <input value={form.batch_number} onChange={e => set('batch_number', e.target.value)} className="w-full px-3 py-2 bg-white border border-gray-200 rounded-lg text-[#101828] text-sm focus:outline-none focus:border-blue-500" />
            </div>
            <div>
              <label className="block text-sm text-gray-400 mb-1">Manufacturer</label>
              <input value={form.manufacturer} onChange={e => set('manufacturer', e.target.value)} className="w-full px-3 py-2 bg-white border border-gray-200 rounded-lg text-[#101828] text-sm focus:outline-none focus:border-blue-500" />
            </div>
          </div>
          <div className="flex justify-end gap-3 pt-2">
            <Button type="button" variant="ghost" onClick={() => setShowModal(false)}>Cancel</Button>
            <Button type="submit" disabled={loading}>{loading ? 'Saving...' : editing ? 'Update' : 'Add Medicine'}</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

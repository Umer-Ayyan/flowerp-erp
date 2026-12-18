'use client';

import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { FlaskConical, Plus, Search, X, Shield } from 'lucide-react';

type Formula = {
  id: string;
  product_name: string;
  generic_name: string;
  drap_registration: string | null;
  strength: string;
  form: string;
  composition: string;
  storage_conditions: string | null;
  manufacturer: string | null;
  is_controlled: boolean;
  notes: string | null;
};

const EMPTY_FORM = {
  product_name: '',
  generic_name: '',
  drap_registration: '',
  strength: '',
  form: 'tablet',
  composition: '',
  storage_conditions: '',
  manufacturer: '',
  is_controlled: false,
  notes: '',
};

export default function FormulasPage() {
  const qc = useQueryClient();
  const [search, setSearch] = useState('');
  const [showAdd, setShowAdd] = useState(false);
  const [editFormula, setEditFormula] = useState<Formula | null>(null);
  const [form, setForm] = useState({ ...EMPTY_FORM });

  const { data, isLoading } = useQuery({
    queryKey: ['pharma-formulas', search],
    queryFn: () => api.get(`/pharma/formulas${search ? `?search=${encodeURIComponent(search)}` : ''}`),
  });

  const formulas: Formula[] = data?.data || [];

  const createMut = useMutation({
    mutationFn: (d: object) => api.post('/pharma/formulas', d),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['pharma-formulas'] }); setShowAdd(false); setForm({ ...EMPTY_FORM }); },
  });

  const updateMut = useMutation({
    mutationFn: ({ id, d }: { id: string; d: object }) => api.put(`/pharma/formulas/${id}`, d),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['pharma-formulas'] }); setEditFormula(null); },
  });

  const openEdit = (f: Formula) => {
    setEditFormula(f);
    setForm({
      product_name: f.product_name,
      generic_name: f.generic_name,
      drap_registration: f.drap_registration || '',
      strength: f.strength,
      form: f.form,
      composition: f.composition,
      storage_conditions: f.storage_conditions || '',
      manufacturer: f.manufacturer || '',
      is_controlled: f.is_controlled,
      notes: f.notes || '',
    });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (editFormula) {
      updateMut.mutate({ id: editFormula.id, d: form });
    } else {
      createMut.mutate(form);
    }
  };

  const isOpen = showAdd || !!editFormula;
  const isSaving = createMut.isPending || updateMut.isPending;

  return (
    <div className="p-6 space-y-5">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-[#101828] flex items-center gap-2">
            <FlaskConical size={22} className="text-blue-400" /> Drug Formula Registry
          </h1>
          <p className="text-slate-400 text-sm mt-1">DRAP registrations, compositions &amp; controlled substances</p>
        </div>
        <button onClick={() => { setShowAdd(true); setForm({ ...EMPTY_FORM }); setEditFormula(null); }}
          className="flex items-center gap-2 px-4 py-2 bg-violet-600 hover:bg-violet-500 text-white text-sm rounded-lg transition-colors">
          <Plus size={15} /> Add Formula
        </button>
      </div>

      {/* Search */}
      <div className="relative w-80">
        <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
        <input
          value={search}
          onChange={e => setSearch(e.target.value)}
          placeholder="Search by name, generic or DRAP #..."
          className="w-full bg-white border border-gray-200 rounded-lg pl-9 pr-3 py-2 text-[#101828] text-sm focus:outline-none focus:border-violet-500"
        />
      </div>

      {/* Table */}
      <div className="bg-white border border-gray-200 rounded-xl overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-white">
            <tr className="text-slate-400 text-xs">
              <th className="text-left px-4 py-3">Product Name</th>
              <th className="text-left px-4 py-3">Generic Name</th>
              <th className="text-left px-4 py-3">DRAP Reg #</th>
              <th className="text-left px-4 py-3">Strength</th>
              <th className="text-left px-4 py-3">Form</th>
              <th className="text-left px-4 py-3">Manufacturer</th>
              <th className="text-left px-4 py-3">Controlled</th>
              <th className="text-left px-4 py-3">Actions</th>
            </tr>
          </thead>
          <tbody>
            {isLoading ? (
              <tr><td colSpan={8} className="text-center py-8 text-slate-500">Loading...</td></tr>
            ) : formulas.length === 0 ? (
              <tr><td colSpan={8} className="text-center py-8 text-slate-500">No formulas found</td></tr>
            ) : (
              formulas.map(f => (
                <tr key={f.id} className="border-t border-gray-200 hover:bg-gray-50 transition-colors">
                  <td className="px-4 py-3 text-[#101828] font-medium">{f.product_name}</td>
                  <td className="px-4 py-3 text-slate-300">{f.generic_name}</td>
                  <td className="px-4 py-3">
                    {f.drap_registration
                      ? <span className="font-mono text-xs text-blue-300">{f.drap_registration}</span>
                      : <span className="text-slate-500 text-xs">—</span>
                    }
                  </td>
                  <td className="px-4 py-3 text-slate-300 text-xs">{f.strength}</td>
                  <td className="px-4 py-3">
                    <span className="px-2 py-0.5 rounded text-xs bg-gray-100 text-slate-300 capitalize">{f.form}</span>
                  </td>
                  <td className="px-4 py-3 text-slate-400 text-xs">{f.manufacturer || '—'}</td>
                  <td className="px-4 py-3">
                    {f.is_controlled
                      ? <span className="flex items-center gap-1 text-xs font-semibold text-red-300 bg-red-900/30 px-2 py-0.5 rounded w-fit">
                          <Shield size={10} /> Controlled
                        </span>
                      : <span className="text-slate-500 text-xs">—</span>
                    }
                  </td>
                  <td className="px-4 py-3">
                    <button onClick={() => openEdit(f)}
                      className="text-xs px-2 py-1 bg-gray-100 hover:bg-slate-600 text-slate-300 rounded transition-colors">
                      Edit
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Modal */}
      {isOpen && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4">
          <div className="bg-white border border-gray-200 rounded-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between p-5 border-b border-gray-200">
              <h2 className="text-[#101828] font-semibold text-lg">{editFormula ? 'Edit Formula' : 'Add Drug Formula'}</h2>
              <button onClick={() => { setShowAdd(false); setEditFormula(null); }} className="text-slate-400 hover:text-[#101828]"><X size={18} /></button>
            </div>
            <form onSubmit={handleSubmit} className="p-5 space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-slate-400 text-xs mb-1 block">Product Name *</label>
                  <input required value={form.product_name} onChange={e => setForm(f => ({ ...f, product_name: e.target.value }))}
                    className="w-full bg-white border border-gray-200 rounded-lg px-3 py-2 text-[#101828] text-sm focus:outline-none focus:border-violet-500" />
                </div>
                <div>
                  <label className="text-slate-400 text-xs mb-1 block">Generic Name *</label>
                  <input required value={form.generic_name} onChange={e => setForm(f => ({ ...f, generic_name: e.target.value }))}
                    className="w-full bg-white border border-gray-200 rounded-lg px-3 py-2 text-[#101828] text-sm focus:outline-none focus:border-violet-500" />
                </div>
                <div>
                  <label className="text-slate-400 text-xs mb-1 block">DRAP Registration #</label>
                  <input value={form.drap_registration} onChange={e => setForm(f => ({ ...f, drap_registration: e.target.value }))}
                    placeholder="e.g. DRAP-2024-001"
                    className="w-full bg-white border border-gray-200 rounded-lg px-3 py-2 text-[#101828] text-sm focus:outline-none focus:border-violet-500" />
                </div>
                <div>
                  <label className="text-slate-400 text-xs mb-1 block">Strength *</label>
                  <input required value={form.strength} onChange={e => setForm(f => ({ ...f, strength: e.target.value }))}
                    placeholder="e.g. 500mg, 250mg/5ml"
                    className="w-full bg-white border border-gray-200 rounded-lg px-3 py-2 text-[#101828] text-sm focus:outline-none focus:border-violet-500" />
                </div>
                <div>
                  <label className="text-slate-400 text-xs mb-1 block">Dosage Form *</label>
                  <select required value={form.form} onChange={e => setForm(f => ({ ...f, form: e.target.value }))}
                    className="w-full bg-white border border-gray-200 rounded-lg px-3 py-2 text-[#101828] text-sm focus:outline-none focus:border-violet-500">
                    {['tablet', 'capsule', 'syrup', 'injection', 'cream', 'ointment', 'drops', 'inhaler', 'powder', 'suppository', 'other'].map(f => (
                      <option key={f} value={f}>{f}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="text-slate-400 text-xs mb-1 block">Manufacturer</label>
                  <input value={form.manufacturer} onChange={e => setForm(f => ({ ...f, manufacturer: e.target.value }))}
                    className="w-full bg-white border border-gray-200 rounded-lg px-3 py-2 text-[#101828] text-sm focus:outline-none focus:border-violet-500" />
                </div>
                <div className="col-span-2">
                  <label className="text-slate-400 text-xs mb-1 block">Composition / Active Ingredients *</label>
                  <textarea required value={form.composition} onChange={e => setForm(f => ({ ...f, composition: e.target.value }))}
                    rows={2} className="w-full bg-white border border-gray-200 rounded-lg px-3 py-2 text-[#101828] text-sm focus:outline-none focus:border-violet-500" />
                </div>
                <div className="col-span-2">
                  <label className="text-slate-400 text-xs mb-1 block">Storage Conditions</label>
                  <input value={form.storage_conditions} onChange={e => setForm(f => ({ ...f, storage_conditions: e.target.value }))}
                    placeholder="e.g. Store below 25°C, away from light"
                    className="w-full bg-white border border-gray-200 rounded-lg px-3 py-2 text-[#101828] text-sm focus:outline-none focus:border-violet-500" />
                </div>
                <div className="col-span-2">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input type="checkbox" checked={form.is_controlled} onChange={e => setForm(f => ({ ...f, is_controlled: e.target.checked }))}
                      className="w-4 h-4 accent-violet-500" />
                    <span className="text-[#101828] text-sm">Controlled Substance</span>
                    <span className="text-slate-400 text-xs">(requires special handling &amp; documentation)</span>
                  </label>
                </div>
                <div className="col-span-2">
                  <label className="text-slate-400 text-xs mb-1 block">Notes</label>
                  <textarea value={form.notes} onChange={e => setForm(f => ({ ...f, notes: e.target.value }))}
                    rows={2} className="w-full bg-white border border-gray-200 rounded-lg px-3 py-2 text-[#101828] text-sm focus:outline-none focus:border-violet-500" />
                </div>
              </div>
              <div className="flex justify-end gap-3 pt-2">
                <button type="button" onClick={() => { setShowAdd(false); setEditFormula(null); }} className="px-4 py-2 text-slate-400 hover:text-[#101828] text-sm">Cancel</button>
                <button type="submit" disabled={isSaving}
                  className="px-5 py-2 bg-violet-600 hover:bg-violet-500 text-white text-sm rounded-lg transition-colors disabled:opacity-50">
                  {isSaving ? 'Saving...' : editFormula ? 'Update Formula' : 'Add Formula'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

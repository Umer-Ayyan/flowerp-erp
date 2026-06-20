'use client';

import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api, getErrorMessage } from '@/lib/api';
import { PageHeader } from '@/components/ui/PageHeader';
import { Modal } from '@/components/ui/Modal';
import { FormField, Input, Textarea } from '@/components/ui/FormField';
import { Button } from '@/components/ui/Button';
import { Plus, Pencil, Trash2, Search, X } from 'lucide-react';
import toast from 'react-hot-toast';

const STATUS_COLORS: Record<string, string> = {
  draft: 'bg-gray-100 text-gray-600',
  active: 'bg-green-100 text-green-700',
  obsolete: 'bg-red-100 text-red-600',
};

const emptyForm = {
  bom_no: '', product_name: '', quantity: '1', unit: 'pcs', status: 'draft', version: '1', notes: '',
};

const emptyItem = { product_name: '', quantity: '', unit: 'pcs', unit_cost: '', notes: '' };

export default function BOMPage() {
  const qc = useQueryClient();
  const [modal, setModal] = useState<'create' | 'edit' | null>(null);
  const [selected, setSelected] = useState<any>(null);
  const [form, setForm] = useState({ ...emptyForm });
  const [items, setItems] = useState<any[]>([{ ...emptyItem }]);
  const [search, setSearch] = useState('');
  const [deleteId, setDeleteId] = useState<string | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: ['boms'],
    queryFn: () => api.get('/manufacturing/bom').then(r => r.data),
  });

  const save = useMutation({
    mutationFn: (payload: any) =>
      modal === 'create'
        ? api.post('/manufacturing/bom', payload)
        : api.put(`/manufacturing/bom/${selected.id}`, payload),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['boms'] });
      toast.success(modal === 'create' ? 'BOM created' : 'BOM updated');
      closeModal();
    },
    onError: (e: any) => toast.error(getErrorMessage(e)),
  });

  const remove = useMutation({
    mutationFn: (id: string) => api.delete(`/manufacturing/bom/${id}`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['boms'] });
      toast.success('BOM deleted');
      setDeleteId(null);
    },
    onError: (e: any) => toast.error(getErrorMessage(e)),
  });

  const openCreate = () => {
    setForm({ ...emptyForm });
    setItems([{ ...emptyItem }]);
    setModal('create');
  };

  const openEdit = (bom: any) => {
    setSelected(bom);
    setForm({
      bom_no: bom.bom_no,
      product_name: bom.product_name,
      quantity: String(bom.quantity),
      unit: bom.unit,
      status: bom.status,
      version: String(bom.version || 1),
      notes: bom.notes || '',
    });
    setItems(bom.items?.length ? bom.items.map((i: any) => ({
      product_name: i.product_name,
      quantity: String(i.quantity),
      unit: i.unit,
      unit_cost: String(i.unit_cost || 0),
      notes: i.notes || '',
    })) : [{ ...emptyItem }]);
    setModal('edit');
  };

  const closeModal = () => { setModal(null); setSelected(null); };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const validItems = items.filter(i => i.product_name.trim());
    save.mutate({
      ...form,
      quantity: parseFloat(form.quantity),
      version: parseInt(form.version),
      items: validItems.map(i => ({
        ...i,
        quantity: parseFloat(i.quantity) || 0,
        unit_cost: parseFloat(i.unit_cost) || 0,
      })),
    });
  };

  const updateItem = (idx: number, field: string, value: string) => {
    setItems(prev => prev.map((item, i) => i === idx ? { ...item, [field]: value } : item));
  };

  const addItem = () => setItems(prev => [...prev, { ...emptyItem }]);
  const removeItem = (idx: number) => setItems(prev => prev.filter((_, i) => i !== idx));

  const bomList = (data || []).filter((b: any) =>
    !search || b.bom_no.toLowerCase().includes(search.toLowerCase()) ||
    b.product_name.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="p-6 space-y-6">
      <PageHeader
        title="Bill of Materials"
        subtitle="Manage product recipes and component lists"
        actions={<Button onClick={openCreate}><Plus size={16} className="mr-1" /> New BOM</Button>}
      />

      {/* Search */}
      <div className="relative max-w-sm">
        <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
        <input
          className="w-full pl-9 pr-4 py-2 border rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          placeholder="Search BOMs..."
          value={search}
          onChange={e => setSearch(e.target.value)}
        />
      </div>

      {/* Table */}
      <div className="bg-white rounded-xl border overflow-hidden">
        {isLoading ? (
          <div className="text-center py-12 text-gray-400">Loading...</div>
        ) : bomList.length === 0 ? (
          <div className="text-center py-12 text-gray-400">No BOMs found. Create your first one.</div>
        ) : (
          <table className="w-full text-sm">
            <thead className="bg-gray-50 border-b">
              <tr>
                {['BOM No', 'Product', 'Quantity', 'Version', 'Status', 'Items', 'Actions'].map(h => (
                  <th key={h} className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {bomList.map((bom: any) => (
                <tr key={bom.id} className="border-b hover:bg-gray-50">
                  <td className="px-4 py-3 font-mono font-medium">{bom.bom_no}</td>
                  <td className="px-4 py-3 font-medium text-gray-900">{bom.product_name}</td>
                  <td className="px-4 py-3 text-gray-600">{bom.quantity} {bom.unit}</td>
                  <td className="px-4 py-3 text-gray-600">v{bom.version}</td>
                  <td className="px-4 py-3">
                    <span className={`px-2 py-1 rounded-full text-xs font-medium ${STATUS_COLORS[bom.status] || 'bg-gray-100 text-gray-600'}`}>
                      {bom.status}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-gray-600">{bom.items?.length || 0} components</td>
                  <td className="px-4 py-3">
                    <div className="flex gap-2">
                      <button onClick={() => openEdit(bom)} className="text-blue-500 hover:text-blue-700"><Pencil size={15} /></button>
                      <button onClick={() => setDeleteId(bom.id)} className="text-red-500 hover:text-red-700"><Trash2 size={15} /></button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* Create/Edit Modal */}
      <Modal open={!!modal} onClose={closeModal} title={modal === 'create' ? 'Create BOM' : 'Edit BOM'} size="xl">
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <FormField label="BOM Number">
              <Input placeholder="Auto-generated" value={form.bom_no} onChange={e => setForm(p => ({ ...p, bom_no: e.target.value }))} />
            </FormField>
            <FormField label="Status">
              <select className="w-full px-3 py-2.5 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-violet-500 bg-white" value={form.status} onChange={e => setForm(p => ({ ...p, status: e.target.value }))}>
                <option value="draft">Draft</option>
                <option value="active">Active</option>
                <option value="obsolete">Obsolete</option>
              </select>
            </FormField>
          </div>
          <FormField label="Finished Product Name" required>
            <Input value={form.product_name} onChange={e => setForm(p => ({ ...p, product_name: e.target.value }))} required />
          </FormField>
          <div className="grid grid-cols-3 gap-4">
            <FormField label="Yield Quantity" required>
              <Input type="number" step="0.01" value={form.quantity} onChange={e => setForm(p => ({ ...p, quantity: e.target.value }))} required />
            </FormField>
            <FormField label="Unit">
              <Input value={form.unit} onChange={e => setForm(p => ({ ...p, unit: e.target.value }))} />
            </FormField>
            <FormField label="Version">
              <Input type="number" min="1" value={form.version} onChange={e => setForm(p => ({ ...p, version: e.target.value }))} />
            </FormField>
          </div>
          <FormField label="Notes">
            <Textarea value={form.notes} onChange={e => setForm(p => ({ ...p, notes: e.target.value }))} rows={2} />
          </FormField>

          {/* Items */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <h4 className="font-medium text-gray-900">Components / Ingredients</h4>
              <button type="button" onClick={addItem} className="text-sm text-blue-600 hover:underline flex items-center gap-1">
                <Plus size={14} /> Add Component
              </button>
            </div>
            <div className="space-y-2">
              {items.map((item, idx) => (
                <div key={idx} className="grid grid-cols-12 gap-2 items-center">
                  <div className="col-span-4">
                    <Input
                      placeholder="Component name"
                      value={item.product_name}
                      onChange={e => updateItem(idx, 'product_name', e.target.value)}
                    />
                  </div>
                  <div className="col-span-2">
                    <Input
                      type="number" step="0.001" placeholder="Qty"
                      value={item.quantity}
                      onChange={e => updateItem(idx, 'quantity', e.target.value)}
                    />
                  </div>
                  <div className="col-span-2">
                    <Input placeholder="Unit" value={item.unit} onChange={e => updateItem(idx, 'unit', e.target.value)} />
                  </div>
                  <div className="col-span-2">
                    <Input
                      type="number" step="0.01" placeholder="Unit cost"
                      value={item.unit_cost}
                      onChange={e => updateItem(idx, 'unit_cost', e.target.value)}
                    />
                  </div>
                  <div className="col-span-1">
                    <button type="button" onClick={() => removeItem(idx)} className="text-red-400 hover:text-red-600">
                      <X size={16} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <Button type="button" variant="secondary" onClick={closeModal}>Cancel</Button>
            <Button type="submit" loading={save.isPending}>
              {modal === 'create' ? 'Create BOM' : 'Save Changes'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Delete Confirm */}
      <Modal open={!!deleteId} onClose={() => setDeleteId(null)} title="Delete BOM" size="sm">
        <p className="text-gray-600 mb-4">Are you sure you want to delete this BOM? This action cannot be undone.</p>
        <div className="flex justify-end gap-3">
          <Button variant="secondary" onClick={() => setDeleteId(null)}>Cancel</Button>
          <Button variant="danger" loading={remove.isPending} onClick={() => remove.mutate(deleteId!)}>Delete</Button>
        </div>
      </Modal>
    </div>
  );
}

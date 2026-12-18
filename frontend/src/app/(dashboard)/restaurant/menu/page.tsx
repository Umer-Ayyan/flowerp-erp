'use client';

import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api, getErrorMessage } from '@/lib/api';
import { PageHeader } from '@/components/ui/PageHeader';
import { Modal } from '@/components/ui/Modal';
import { FormField, Input, Select, Textarea } from '@/components/ui/FormField';
import { Button } from '@/components/ui/Button';
import { Plus, Pencil, Trash2, Leaf, Clock } from 'lucide-react';
import toast from 'react-hot-toast';

const COLORS = ['#ef4444','#FF5A00','#eab308','#22c55e','#06b6d4','#3b82f6','#1D2939','#ec4899'];

const emptyCategory = { name: '', description: '', sort_order: '0', color: '#3b82f6' };
const emptyItem = {
  category_id: '', name: '', description: '', price: '', cost: '',
  tax_rate: '0', is_available: true, is_vegetarian: false,
  preparation_time: '', allergens: '', sort_order: '0',
};

export default function MenuPage() {
  const qc = useQueryClient();
  const [catModal, setCatModal] = useState<'create' | 'edit' | null>(null);
  const [itemModal, setItemModal] = useState<'create' | 'edit' | null>(null);
  const [selectedCat, setSelectedCat] = useState<any>(null);
  const [selectedItem, setSelectedItem] = useState<any>(null);
  const [catForm, setCatForm] = useState({ ...emptyCategory });
  const [itemForm, setItemForm] = useState({ ...emptyItem });
  const [activeCat, setActiveCat] = useState<string | null>(null);
  const [deleteId, setDeleteId] = useState<{ type: 'cat' | 'item'; id: string } | null>(null);

  const { data: categories } = useQuery({
    queryKey: ['menu-categories'],
    queryFn: () => api.get('/restaurant/menu/categories').then(r => r.data),
  });

  const { data: items } = useQuery({
    queryKey: ['menu-items', activeCat],
    queryFn: () => api.get(`/restaurant/menu/items${activeCat ? `?category_id=${activeCat}` : ''}`).then(r => r.data),
  });

  const saveCategory = useMutation({
    mutationFn: (p: any) => catModal === 'create' ? api.post('/restaurant/menu/categories', p) : api.put(`/restaurant/menu/categories/${selectedCat.id}`, p),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['menu-categories'] }); toast.success('Category saved'); setCatModal(null); },
    onError: (e: any) => toast.error(getErrorMessage(e)),
  });

  const saveItem = useMutation({
    mutationFn: (p: any) => itemModal === 'create' ? api.post('/restaurant/menu/items', p) : api.put(`/restaurant/menu/items/${selectedItem.id}`, p),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['menu-items'] }); toast.success('Item saved'); setItemModal(null); },
    onError: (e: any) => toast.error(getErrorMessage(e)),
  });

  const deleteItem = useMutation({
    mutationFn: ({ type, id }: { type: string; id: string }) =>
      type === 'cat' ? api.delete(`/restaurant/menu/categories/${id}`) : api.delete(`/restaurant/menu/items/${id}`),
    onSuccess: (_, { type }) => {
      qc.invalidateQueries({ queryKey: type === 'cat' ? ['menu-categories'] : ['menu-items'] });
      toast.success('Deleted');
      setDeleteId(null);
    },
    onError: (e: any) => toast.error(getErrorMessage(e)),
  });

  const cats = categories || [];
  const itemList = items || [];
  const filteredItems = activeCat ? itemList.filter((i: any) => i.category_id === activeCat) : itemList;

  return (
    <div className="p-6 space-y-6">
      <PageHeader
        title="Menu Management"
        subtitle="Categories and menu items"
        actions={
          <div className="flex gap-2">
            <Button variant="secondary" onClick={() => { setCatForm({ ...emptyCategory }); setCatModal('create'); }}>
              <Plus size={15} className="mr-1" /> Category
            </Button>
            <Button onClick={() => { setItemForm({ ...emptyItem, category_id: activeCat || '' }); setItemModal('create'); }}>
              <Plus size={15} className="mr-1" /> Menu Item
            </Button>
          </div>
        }
      />

      <div className="flex gap-6">
        {/* Categories sidebar */}
        <div className="w-56 flex-shrink-0">
          <h3 className="text-xs font-semibold text-gray-500 uppercase mb-2">Categories</h3>
          <div className="space-y-1">
            <button
              onClick={() => setActiveCat(null)}
              className={`w-full text-left px-3 py-2 rounded-lg text-sm transition-colors ${!activeCat ? 'bg-blue-50 text-blue-700 font-medium' : 'hover:bg-gray-50 text-gray-700'}`}
            >
              All Items ({itemList.length})
            </button>
            {cats.map((c: any) => (
              <div key={c.id} className={`flex items-center gap-2 px-3 py-2 rounded-lg cursor-pointer group transition-colors ${activeCat === c.id ? 'bg-blue-50' : 'hover:bg-gray-50'}`}
                onClick={() => setActiveCat(c.id)}>
                <span className="w-3 h-3 rounded-full flex-shrink-0" style={{ backgroundColor: c.color || '#3b82f6' }} />
                <span className={`text-sm flex-1 ${activeCat === c.id ? 'text-blue-700 font-medium' : 'text-gray-700'}`}>{c.name}</span>
                <span className="text-xs text-gray-400">{c.item_count}</span>
                <div className="hidden group-hover:flex gap-1">
                  <button onClick={e => { e.stopPropagation(); setSelectedCat(c); setCatForm({ name: c.name, description: c.description || '', sort_order: String(c.sort_order), color: c.color || '#3b82f6' }); setCatModal('edit'); }} className="text-blue-400 hover:text-blue-600"><Pencil size={12} /></button>
                  <button onClick={e => { e.stopPropagation(); setDeleteId({ type: 'cat', id: c.id }); }} className="text-red-400 hover:text-red-600"><Trash2 size={12} /></button>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Items grid */}
        <div className="flex-1">
          {filteredItems.length === 0 ? (
            <div className="bg-white rounded-xl border p-12 text-center text-gray-400">
              No items in this category yet.
            </div>
          ) : (
            <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-4">
              {filteredItems.map((item: any) => (
                <div key={item.id} className={`bg-white rounded-xl border p-4 relative group ${!item.is_available ? 'opacity-60' : ''}`}>
                  <div className="absolute top-3 right-3 hidden group-hover:flex gap-1">
                    <button onClick={() => { setSelectedItem(item); setItemForm({ ...item, price: String(item.price), cost: String(item.cost), tax_rate: String(item.tax_rate), preparation_time: item.preparation_time ? String(item.preparation_time) : '', sort_order: String(item.sort_order) }); setItemModal('edit'); }} className="text-blue-400 hover:text-blue-600 bg-white rounded p-1 shadow"><Pencil size={12} /></button>
                    <button onClick={() => setDeleteId({ type: 'item', id: item.id })} className="text-red-400 hover:text-red-600 bg-white rounded p-1 shadow"><Trash2 size={12} /></button>
                  </div>
                  <div className="mb-2">
                    <div className="flex items-start gap-1">
                      {item.is_vegetarian && <Leaf size={12} className="text-green-500 mt-1 flex-shrink-0" />}
                      <h4 className="font-medium text-gray-900 text-sm leading-tight">{item.name}</h4>
                    </div>
                    {item.description && <p className="text-xs text-gray-400 mt-1 line-clamp-2">{item.description}</p>}
                  </div>
                  <div className="flex items-center justify-between mt-3">
                    <span className="text-base font-bold text-gray-900">PKR {item.price.toLocaleString()}</span>
                    {item.preparation_time && (
                      <span className="flex items-center gap-1 text-xs text-gray-400"><Clock size={11} />{item.preparation_time}m</span>
                    )}
                  </div>
                  {!item.is_available && (
                    <span className="absolute bottom-2 right-2 text-xs bg-red-100 text-red-600 px-1.5 py-0.5 rounded">Unavailable</span>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Category Modal */}
      <Modal open={!!catModal} onClose={() => setCatModal(null)} title={catModal === 'create' ? 'Add Category' : 'Edit Category'} size="sm">
        <form onSubmit={e => { e.preventDefault(); saveCategory.mutate({ ...catForm, sort_order: parseInt(catForm.sort_order) }); }} className="space-y-4">
          <FormField label="Category Name" required>
            <Input value={catForm.name} onChange={e => setCatForm(p => ({ ...p, name: e.target.value }))} required />
          </FormField>
          <FormField label="Description">
            <Textarea value={catForm.description} onChange={e => setCatForm(p => ({ ...p, description: e.target.value }))} rows={2} />
          </FormField>
          <FormField label="Color">
            <div className="flex gap-2 flex-wrap">
              {COLORS.map(c => (
                <button key={c} type="button" onClick={() => setCatForm(p => ({ ...p, color: c }))}
                  className={`w-7 h-7 rounded-full border-2 transition-transform ${catForm.color === c ? 'border-gray-900 scale-110' : 'border-transparent'}`}
                  style={{ backgroundColor: c }} />
              ))}
            </div>
          </FormField>
          <div className="flex justify-end gap-3">
            <Button type="button" variant="secondary" onClick={() => setCatModal(null)}>Cancel</Button>
            <Button type="submit" loading={saveCategory.isPending}>Save</Button>
          </div>
        </form>
      </Modal>

      {/* Item Modal */}
      <Modal open={!!itemModal} onClose={() => setItemModal(null)} title={itemModal === 'create' ? 'Add Menu Item' : 'Edit Menu Item'} size="lg">
        <form onSubmit={e => { e.preventDefault(); saveItem.mutate({ ...itemForm, price: parseFloat(itemForm.price), cost: parseFloat(itemForm.cost || '0'), tax_rate: parseFloat(itemForm.tax_rate || '0'), preparation_time: itemForm.preparation_time ? parseInt(itemForm.preparation_time) : null, sort_order: parseInt(itemForm.sort_order || '0') }); }} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <FormField label="Category" required>
              <Select value={itemForm.category_id} onChange={e => setItemForm(p => ({ ...p, category_id: e.target.value }))} required>
                <option value="">— Select Category —</option>
                {cats.map((c: any) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </Select>
            </FormField>
            <FormField label="Item Name" required>
              <Input value={itemForm.name} onChange={e => setItemForm(p => ({ ...p, name: e.target.value }))} required />
            </FormField>
          </div>
          <FormField label="Description">
            <Textarea value={itemForm.description} onChange={e => setItemForm(p => ({ ...p, description: e.target.value }))} rows={2} />
          </FormField>
          <div className="grid grid-cols-3 gap-4">
            <FormField label="Price (PKR)" required>
              <Input type="number" step="0.01" value={itemForm.price} onChange={e => setItemForm(p => ({ ...p, price: e.target.value }))} required />
            </FormField>
            <FormField label="Cost (PKR)">
              <Input type="number" step="0.01" value={itemForm.cost} onChange={e => setItemForm(p => ({ ...p, cost: e.target.value }))} />
            </FormField>
            <FormField label="Tax Rate (%)">
              <Input type="number" step="0.01" value={itemForm.tax_rate} onChange={e => setItemForm(p => ({ ...p, tax_rate: e.target.value }))} />
            </FormField>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <FormField label="Prep Time (minutes)">
              <Input type="number" value={itemForm.preparation_time} onChange={e => setItemForm(p => ({ ...p, preparation_time: e.target.value }))} placeholder="e.g. 15" />
            </FormField>
            <FormField label="Allergens">
              <Input value={itemForm.allergens} onChange={e => setItemForm(p => ({ ...p, allergens: e.target.value }))} placeholder="e.g. Nuts, Dairy" />
            </FormField>
          </div>
          <div className="flex gap-6">
            <label className="flex items-center gap-2 text-sm cursor-pointer">
              <input type="checkbox" checked={itemForm.is_available} onChange={e => setItemForm(p => ({ ...p, is_available: e.target.checked }))} className="rounded" />
              Available
            </label>
            <label className="flex items-center gap-2 text-sm cursor-pointer">
              <input type="checkbox" checked={itemForm.is_vegetarian} onChange={e => setItemForm(p => ({ ...p, is_vegetarian: e.target.checked }))} className="rounded" />
              <Leaf size={13} className="text-green-500" /> Vegetarian
            </label>
          </div>
          <div className="flex justify-end gap-3">
            <Button type="button" variant="secondary" onClick={() => setItemModal(null)}>Cancel</Button>
            <Button type="submit" loading={saveItem.isPending}>Save Item</Button>
          </div>
        </form>
      </Modal>

      {/* Delete Confirm */}
      <Modal open={!!deleteId} onClose={() => setDeleteId(null)} title="Confirm Delete" size="sm">
        <p className="text-gray-600 mb-4">Are you sure? This cannot be undone.</p>
        <div className="flex justify-end gap-3">
          <Button variant="secondary" onClick={() => setDeleteId(null)}>Cancel</Button>
          <Button variant="danger" loading={deleteItem.isPending} onClick={() => deleteItem.mutate(deleteId!)}>Delete</Button>
        </div>
      </Modal>
    </div>
  );
}

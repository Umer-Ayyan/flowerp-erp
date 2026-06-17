'use client';

import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { PageHeader } from '@/components/ui/PageHeader';
import { DataTable } from '@/components/ui/DataTable';
import { Pagination } from '@/components/ui/Pagination';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { Modal } from '@/components/ui/Modal';
import { FormField, Input, Select, Textarea } from '@/components/ui/FormField';
import { formatCurrency } from '@/lib/utils';
import { Plus, Search, Pencil, Trash2 } from 'lucide-react';
import toast from 'react-hot-toast';

const emptyForm = {
  name: '', sku: '', description: '', sale_price: '', cost_price: '',
  tax_rate: '17', track_stock: true, uom_id: '', reorder_point: '0', category_id: '',
};

export default function ProductsPage() {
  const qc = useQueryClient();
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [modal, setModal] = useState<'create' | 'edit' | null>(null);
  const [selected, setSelected] = useState<any>(null);
  const [form, setForm] = useState({ ...emptyForm });
  const [deleteId, setDeleteId] = useState<string | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: ['products', page, search],
    queryFn: () => api.get(`/inventory/products?page=${page}&page_size=20&search=${search}`).then(r => r.data),
  });

  const { data: categories } = useQuery({
    queryKey: ['product-categories'],
    queryFn: () => api.get('/inventory/categories').then(r => r.data),
  });

  const { data: uomData } = useQuery({
    queryKey: ['uom'],
    queryFn: () => api.get('/inventory/uom').then(r => r.data),
  });

  const save = useMutation({
    mutationFn: (payload: any) =>
      modal === 'create'
        ? api.post('/inventory/products', payload)
        : api.put(`/inventory/products/${selected.id}`, payload),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['products'] });
      toast.success(modal === 'create' ? 'Product created' : 'Product updated');
      closeModal();
    },
    onError: (e: any) => toast.error(e?.response?.data?.detail || 'Failed to save'),
  });

  const remove = useMutation({
    mutationFn: (id: string) => api.delete(`/inventory/products/${id}`),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['products'] }); toast.success('Product deleted'); setDeleteId(null); },
    onError: () => toast.error('Failed to delete'),
  });

  const openCreate = () => {
    const firstUom = uomData?.items?.[0];
    setForm({ ...emptyForm, uom_id: firstUom?.id || '' });
    setModal('create');
  };
  const openEdit = (row: any) => {
    setSelected(row);
    setForm({
      name: row.name, sku: row.sku, description: row.description || '',
      sale_price: String(row.sale_price), cost_price: String(row.cost_price),
      tax_rate: String(row.tax_rate), track_stock: row.track_stock,
      uom_id: row.uom_id || '', reorder_point: String(row.reorder_point || 0),
      category_id: row.category_id || '',
    });
    setModal('edit');
  };
  const closeModal = () => { setModal(null); setSelected(null); };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    save.mutate({
      name: form.name,
      sku: form.sku,
      description: form.description || undefined,
      sale_price: parseFloat(form.sale_price) || 0,
      cost_price: parseFloat(form.cost_price) || 0,
      tax_rate: parseFloat(form.tax_rate) || 0,
      track_stock: form.track_stock,
      uom_id: form.uom_id || undefined,
      reorder_point: parseInt(form.reorder_point) || 0,
      category_id: form.category_id || undefined,
    });
  };

  const f = (k: string) => (e: any) => setForm(p => ({ ...p, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value }));

  const categoryOptions = (categories?.items || categories || []).map((c: any) => ({ value: c.id, label: c.name }));
  const uomOptions = (uomData?.items || []).map((u: any) => ({ value: u.id, label: `${u.name} (${u.abbreviation})` }));

  const columns = [
    { key: 'sku', header: 'SKU', render: (r: any) => <span className="font-mono text-xs bg-gray-100 px-2 py-0.5 rounded">{r.sku}</span> },
    { key: 'name', header: 'Product', render: (r: any) => (
      <div>
        <p className="font-medium text-gray-900">{r.name}</p>
        <p className="text-xs text-gray-400">{r.category_name || r.uom_name || '—'}</p>
      </div>
    )},
    { key: 'sale_price', header: 'Sale Price', render: (r: any) => <span className="font-semibold">{formatCurrency(r.sale_price)}</span> },
    { key: 'cost_price', header: 'Cost Price', render: (r: any) => formatCurrency(r.cost_price) },
    { key: 'uom', header: 'Unit', render: (r: any) => r.uom_name || '—' },
    { key: 'status', header: 'Status', render: (r: any) => <StatusBadge status={r.status || 'ACTIVE'} /> },
    { key: 'actions', header: '', render: (r: any) => (
      <div className="flex gap-2 justify-end" onClick={e => e.stopPropagation()}>
        <button onClick={() => openEdit(r)} className="p-1.5 rounded-lg hover:bg-blue-50 text-blue-600 transition-colors"><Pencil className="h-4 w-4" /></button>
        <button onClick={() => setDeleteId(r.id)} className="p-1.5 rounded-lg hover:bg-red-50 text-red-500 transition-colors"><Trash2 className="h-4 w-4" /></button>
      </div>
    )},
  ];

  return (
    <div className="space-y-4">
      <PageHeader
        title="Products"
        subtitle={`${data?.total || 0} products in catalog`}
        actions={
          <button onClick={openCreate} className="flex items-center gap-2 bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 transition-colors text-sm font-medium">
            <Plus className="h-4 w-4" /> Add Product
          </button>
        }
      />

      <div className="relative max-w-sm">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
        <input value={search} onChange={e => { setSearch(e.target.value); setPage(1); }}
          placeholder="Search products..." className="w-full pl-9 pr-4 py-2 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
      </div>

      <DataTable columns={columns} data={data?.items || []} isLoading={isLoading} />
      <Pagination page={page} totalPages={data?.pages || 1} total={data?.total} onPageChange={setPage} />

      <Modal open={!!modal} onClose={closeModal} title={modal === 'create' ? 'Add Product' : 'Edit Product'} size="lg">
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <FormField label="Product Name" required>
              <Input value={form.name} onChange={f('name')} required placeholder="e.g. Surf Excel 1kg" />
            </FormField>
            <FormField label="SKU" required>
              <Input value={form.sku} onChange={f('sku')} required placeholder="e.g. SE-1KG" />
            </FormField>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <FormField label="Sale Price (PKR)" required>
              <Input type="number" step="0.01" value={form.sale_price} onChange={f('sale_price')} required placeholder="0.00" />
            </FormField>
            <FormField label="Cost Price (PKR)">
              <Input type="number" step="0.01" value={form.cost_price} onChange={f('cost_price')} placeholder="0.00" />
            </FormField>
          </div>
          <div className="grid grid-cols-3 gap-4">
            <FormField label="Tax Rate %">
              <Input type="number" step="0.01" value={form.tax_rate} onChange={f('tax_rate')} />
            </FormField>
            <FormField label="Unit of Measure">
              {uomOptions.length > 0
                ? <Select value={form.uom_id} onChange={f('uom_id')} options={uomOptions} placeholder="Select unit" />
                : <Input value="PCS (auto)" disabled />
              }
            </FormField>
            <FormField label="Reorder Point">
              <Input type="number" value={form.reorder_point} onChange={f('reorder_point')} />
            </FormField>
          </div>
          {categoryOptions.length > 0 && (
            <FormField label="Category">
              <Select value={form.category_id} onChange={f('category_id')} options={categoryOptions} placeholder="Select category" />
            </FormField>
          )}
          <FormField label="Description">
            <Textarea value={form.description} onChange={f('description')} placeholder="Product description..." />
          </FormField>
          <label className="flex items-center gap-2 text-sm text-gray-700 cursor-pointer">
            <input type="checkbox" checked={form.track_stock} onChange={f('track_stock')} className="rounded" />
            Track Stock Levels
          </label>
          <div className="flex justify-end gap-3 pt-2">
            <button type="button" onClick={closeModal} className="px-4 py-2 text-sm text-gray-600 border border-gray-300 rounded-lg hover:bg-gray-50">Cancel</button>
            <button type="submit" disabled={save.isPending} className="px-4 py-2 text-sm bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50">
              {save.isPending ? 'Saving...' : modal === 'create' ? 'Create Product' : 'Save Changes'}
            </button>
          </div>
        </form>
      </Modal>

      <Modal open={!!deleteId} onClose={() => setDeleteId(null)} title="Delete Product" size="sm">
        <p className="text-gray-600 mb-6">Are you sure you want to delete this product? This action cannot be undone.</p>
        <div className="flex justify-end gap-3">
          <button onClick={() => setDeleteId(null)} className="px-4 py-2 text-sm border border-gray-300 rounded-lg hover:bg-gray-50">Cancel</button>
          <button onClick={() => remove.mutate(deleteId!)} disabled={remove.isPending}
            className="px-4 py-2 text-sm bg-red-600 text-white rounded-lg hover:bg-red-700 disabled:opacity-50">
            {remove.isPending ? 'Deleting...' : 'Delete'}
          </button>
        </div>
      </Modal>
    </div>
  );
}

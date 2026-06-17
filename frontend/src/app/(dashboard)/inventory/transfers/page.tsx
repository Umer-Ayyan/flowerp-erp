'use client';
import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api, getErrorMessage } from '@/lib/api';
import { PageHeader } from '@/components/ui/PageHeader';
import { DataTable } from '@/components/ui/DataTable';
import { Pagination } from '@/components/ui/Pagination';
import { Modal } from '@/components/ui/Modal';
import { FormField, Input, Select, Textarea } from '@/components/ui/FormField';
import { Plus } from 'lucide-react';
import toast from 'react-hot-toast';

export default function TransfersPage() {
  const qc = useQueryClient();
  const [page, setPage] = useState(1);
  const [modal, setModal] = useState(false);
  const [form, setForm] = useState({ from_warehouse_id: '', to_warehouse_id: '', notes: '' });
  const [items, setItems] = useState([{ product_id: '', quantity: 1 }]);

  const { data, isLoading } = useQuery({ queryKey: ['transfers', page], queryFn: () => api.get(`/inventory/transfers?page=${page}&page_size=20`).then(r => r.data) });
  const { data: products } = useQuery({ queryKey: ['products-list'], queryFn: () => api.get('/inventory/products?page_size=200').then(r => r.data) });
  const { data: warehouses } = useQuery({ queryKey: ['warehouses'], queryFn: () => api.get('/inventory/warehouses?page_size=100').then(r => r.data) });

  const create = useMutation({
    mutationFn: (p: any) => api.post('/inventory/transfers', p),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['transfers'] }); toast.success('Transfer created'); setModal(false); },
    onError: (e: any) => toast.error(getErrorMessage(e)),
  });

  const warehouseOpts = (warehouses?.items || warehouses || []).map((w: any) => ({ value: w.id, label: w.name }));
  const productOpts = (products?.items || []).map((p: any) => ({ value: p.id, label: p.name }));

  const STATUS_COLORS: Record<string, string> = { draft: 'bg-gray-100 text-gray-600', in_transit: 'bg-yellow-100 text-yellow-700', completed: 'bg-green-100 text-green-700', cancelled: 'bg-red-100 text-red-600' };

  const columns = [
    { key: 'reference', header: 'Reference', render: (r: any) => <span className="font-mono font-semibold text-violet-600">{r.reference || r.id?.slice(0,8)}</span> },
    { key: 'from', header: 'From', render: (r: any) => r.from_warehouse?.name || '—' },
    { key: 'to', header: 'To', render: (r: any) => r.to_warehouse?.name || '—' },
    { key: 'date', header: 'Date', render: (r: any) => new Date(r.created_at).toLocaleDateString('en-PK') },
    { key: 'status', header: 'Status', render: (r: any) => <span className={`px-2 py-0.5 rounded-full text-xs font-medium capitalize ${STATUS_COLORS[r.status] || 'bg-gray-100 text-gray-600'}`}>{r.status || 'draft'}</span> },
  ];

  return (
    <div className="space-y-4">
      <PageHeader title="Stock Transfers" subtitle="Move stock between warehouses"
        actions={<button onClick={() => setModal(true)} className="flex items-center gap-2 bg-violet-600 text-white px-4 py-2 rounded-xl hover:bg-violet-700 text-sm font-medium"><Plus className="h-4 w-4" /> New Transfer</button>} />
      <DataTable columns={columns} data={data?.items || []} isLoading={isLoading} />
      <Pagination page={page} totalPages={data?.pages || 1} total={data?.total} onPageChange={setPage} />

      <Modal open={modal} onClose={() => setModal(false)} title="New Stock Transfer" size="lg">
        <form onSubmit={e => { e.preventDefault(); create.mutate({ ...form, items: items.filter(i => i.product_id) }); }} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <FormField label="From Warehouse" required><Select value={form.from_warehouse_id} onChange={e => setForm(p => ({ ...p, from_warehouse_id: e.target.value }))} options={warehouseOpts} placeholder="Select" required /></FormField>
            <FormField label="To Warehouse" required><Select value={form.to_warehouse_id} onChange={e => setForm(p => ({ ...p, to_warehouse_id: e.target.value }))} options={warehouseOpts} placeholder="Select" required /></FormField>
          </div>
          <div>
            <div className="flex justify-between mb-2"><h3 className="text-sm font-semibold text-gray-700">Items</h3><button type="button" onClick={() => setItems(p => [...p, { product_id: '', quantity: 1 }])} className="text-xs text-violet-600 font-medium">+ Add</button></div>
            {items.map((item, i) => (
              <div key={i} className="grid grid-cols-12 gap-2 mb-2 bg-gray-50 p-3 rounded-lg">
                <div className="col-span-8"><Select value={item.product_id} onChange={e => setItems(p => p.map((x, j) => j === i ? { ...x, product_id: e.target.value } : x))} options={productOpts} placeholder="Select product" /></div>
                <div className="col-span-3"><Input type="number" min="1" value={item.quantity} onChange={e => setItems(p => p.map((x, j) => j === i ? { ...x, quantity: parseInt(e.target.value) } : x))} placeholder="Qty" /></div>
                <div className="col-span-1 flex items-center justify-center">{items.length > 1 && <button type="button" onClick={() => setItems(p => p.filter((_, j) => j !== i))} className="text-red-400">✕</button>}</div>
              </div>
            ))}
          </div>
          <FormField label="Notes"><Textarea value={form.notes} onChange={e => setForm(p => ({ ...p, notes: e.target.value }))} /></FormField>
          <div className="flex justify-end gap-3 pt-2">
            <button type="button" onClick={() => setModal(false)} className="px-4 py-2 text-sm border border-gray-300 rounded-lg hover:bg-gray-50">Cancel</button>
            <button type="submit" disabled={create.isPending} className="px-4 py-2 text-sm bg-violet-600 text-white rounded-xl hover:bg-violet-700 disabled:opacity-50">{create.isPending ? 'Creating...' : 'Create Transfer'}</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

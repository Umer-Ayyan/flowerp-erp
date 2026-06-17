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

export default function AdjustmentsPage() {
  const qc = useQueryClient();
  const [page, setPage] = useState(1);
  const [modal, setModal] = useState(false);
  const [items, setItems] = useState([{ product_id: '', warehouse_id: '', quantity: 0, reason: 'correction' }]);
  const [notes, setNotes] = useState('');

  const { data, isLoading } = useQuery({
    queryKey: ['adjustments', page],
    queryFn: () => api.get(`/inventory/adjustments?page=${page}&page_size=20`).then(r => r.data),
  });
  const { data: products } = useQuery({ queryKey: ['products-list'], queryFn: () => api.get('/inventory/products?page_size=200').then(r => r.data) });
  const { data: warehouses } = useQuery({ queryKey: ['warehouses'], queryFn: () => api.get('/inventory/warehouses?page_size=100').then(r => r.data) });

  const create = useMutation({
    mutationFn: (p: any) => api.post('/inventory/adjustments', p),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['adjustments'] }); toast.success('Adjustment created'); setModal(false); setItems([{ product_id: '', warehouse_id: '', quantity: 0, reason: 'correction' }]); setNotes(''); },
    onError: (e: any) => toast.error(getErrorMessage(e)),
  });

  const productOpts = (products?.items || []).map((p: any) => ({ value: p.id, label: p.name }));
  const warehouseOpts = (warehouses?.items || warehouses || []).map((w: any) => ({ value: w.id, label: w.name }));
  const reasonOpts = [{ value: 'correction', label: 'Correction' }, { value: 'damage', label: 'Damage' }, { value: 'expiry', label: 'Expiry' }, { value: 'theft', label: 'Theft' }, { value: 'return', label: 'Return' }];

  const columns = [
    { key: 'reference', header: 'Reference', render: (r: any) => <span className="font-mono text-sm font-medium">{r.reference || r.id?.slice(0,8)}</span> },
    { key: 'date', header: 'Date', render: (r: any) => new Date(r.created_at).toLocaleDateString('en-PK') },
    { key: 'items', header: 'Items', render: (r: any) => `${r.items?.length || 0} products` },
    { key: 'notes', header: 'Notes', render: (r: any) => r.notes || '—' },
    { key: 'status', header: 'Status', render: (r: any) => <span className="px-2 py-0.5 rounded-full text-xs font-medium bg-green-100 text-green-700 capitalize">{r.status || 'posted'}</span> },
  ];

  return (
    <div className="space-y-4">
      <PageHeader title="Stock Adjustments" subtitle="Correct inventory discrepancies"
        actions={<button onClick={() => setModal(true)} className="flex items-center gap-2 bg-violet-600 text-white px-4 py-2 rounded-xl hover:bg-violet-700 text-sm font-medium"><Plus className="h-4 w-4" /> New Adjustment</button>} />
      <DataTable columns={columns} data={data?.items || []} isLoading={isLoading} />
      <Pagination page={page} totalPages={data?.pages || 1} total={data?.total} onPageChange={setPage} />

      <Modal open={modal} onClose={() => setModal(false)} title="New Stock Adjustment" size="lg">
        <form onSubmit={e => { e.preventDefault(); create.mutate({ notes, items: items.filter(i => i.product_id && i.warehouse_id) }); }} className="space-y-4">
          <div className="space-y-2">
            <div className="flex justify-between items-center">
              <h3 className="text-sm font-semibold text-gray-700">Adjustment Items</h3>
              <button type="button" onClick={() => setItems(p => [...p, { product_id: '', warehouse_id: '', quantity: 0, reason: 'correction' }])} className="text-xs text-violet-600 font-medium">+ Add Item</button>
            </div>
            {items.map((item, i) => (
              <div key={i} className="grid grid-cols-12 gap-2 bg-gray-50 p-3 rounded-lg">
                <div className="col-span-4"><Select value={item.product_id} onChange={e => setItems(p => p.map((x, j) => j === i ? { ...x, product_id: e.target.value } : x))} options={productOpts} placeholder="Product" /></div>
                <div className="col-span-3"><Select value={item.warehouse_id} onChange={e => setItems(p => p.map((x, j) => j === i ? { ...x, warehouse_id: e.target.value } : x))} options={warehouseOpts} placeholder="Warehouse" /></div>
                <div className="col-span-2"><Input type="number" value={item.quantity} onChange={e => setItems(p => p.map((x, j) => j === i ? { ...x, quantity: parseInt(e.target.value) } : x))} placeholder="Qty" /></div>
                <div className="col-span-2"><Select value={item.reason} onChange={e => setItems(p => p.map((x, j) => j === i ? { ...x, reason: e.target.value } : x))} options={reasonOpts} /></div>
                <div className="col-span-1 flex items-center justify-center">
                  {items.length > 1 && <button type="button" onClick={() => setItems(p => p.filter((_, j) => j !== i))} className="text-red-400 hover:text-red-600">✕</button>}
                </div>
              </div>
            ))}
          </div>
          <FormField label="Notes"><Textarea value={notes} onChange={e => setNotes(e.target.value)} placeholder="Reason for adjustment..." /></FormField>
          <div className="flex justify-end gap-3 pt-2">
            <button type="button" onClick={() => setModal(false)} className="px-4 py-2 text-sm border border-gray-300 rounded-lg hover:bg-gray-50">Cancel</button>
            <button type="submit" disabled={create.isPending} className="px-4 py-2 text-sm bg-violet-600 text-white rounded-xl hover:bg-violet-700 disabled:opacity-50">{create.isPending ? 'Saving...' : 'Post Adjustment'}</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

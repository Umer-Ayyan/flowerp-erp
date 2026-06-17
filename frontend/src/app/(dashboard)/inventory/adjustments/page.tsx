'use client';

import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api, getErrorMessage } from '@/lib/api';
import { PageHeader } from '@/components/ui/PageHeader';
import { DataTable } from '@/components/ui/DataTable';
import { Pagination } from '@/components/ui/Pagination';
import { Modal } from '@/components/ui/Modal';
import { FormField, Input, Select, Textarea } from '@/components/ui/FormField';
import { Button } from '@/components/ui/Button';
import { Plus, XCircle, Package } from 'lucide-react';
import toast from 'react-hot-toast';

const REASON_OPTS = [
  { value: 'counting_error', label: 'Counting Error / Opening Stock' },
  { value: 'damaged',        label: 'Damaged' },
  { value: 'expired',        label: 'Expired' },
  { value: 'theft',          label: 'Theft / Loss' },
  { value: 'production',     label: 'Production' },
  { value: 'sample',         label: 'Sample / Demo' },
  { value: 'other',          label: 'Other' },
];

const emptyItem = { product_id: '', quantity_actual: '', unit_cost: '' };

export default function AdjustmentsPage() {
  const qc = useQueryClient();
  const [page, setPage] = useState(1);
  const [modal, setModal] = useState(false);
  const [items, setItems] = useState([{ ...emptyItem }]);
  const [warehouse_id, setWarehouse] = useState('');
  const [reason, setReason] = useState('counting_error');
  const [notes, setNotes] = useState('');

  const { data, isLoading } = useQuery({
    queryKey: ['adjustments', page],
    queryFn: () => api.get(`/inventory/stock/adjustments?page=${page}&page_size=20`).then(r => r.data),
  });
  const { data: products } = useQuery({
    queryKey: ['products-list'],
    queryFn: () => api.get('/inventory/products?page_size=200').then(r => r.data),
  });
  const { data: warehouses } = useQuery({
    queryKey: ['warehouses-list'],
    queryFn: () => api.get('/inventory/warehouses').then(r => r.data),
  });

  const create = useMutation({
    mutationFn: (p: any) => api.post('/inventory/stock/adjustments', p),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['adjustments'] });
      qc.invalidateQueries({ queryKey: ['stock-levels'] });
      toast.success('Stock adjustment posted!');
      setModal(false);
      setItems([{ ...emptyItem }]);
      setWarehouse('');
      setReason('counting_error');
      setNotes('');
    },
    onError: (e: any) => toast.error(getErrorMessage(e)),
  });

  const productOpts  = (products?.items  || []).map((p: any) => ({ value: p.id, label: `${p.name} (${p.sku})` }));
  const warehouseOpts = (warehouses?.items || warehouses || []).map((w: any) => ({ value: w.id, label: w.name }));

  const updateItem = (i: number, k: string, v: string) =>
    setItems(p => p.map((x, j) => j === i ? { ...x, [k]: v } : x));

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const validItems = items.filter(i => i.product_id && i.quantity_actual);
    if (!validItems.length)    { toast.error('Add at least one product'); return; }
    if (!warehouse_id)         { toast.error('Select a warehouse'); return; }
    create.mutate({
      warehouse_id,
      reason,
      notes: notes || undefined,
      items: validItems.map(i => ({
        product_id:    i.product_id,
        quantity_actual: parseFloat(i.quantity_actual) || 0,
        unit_cost:     i.unit_cost ? parseFloat(i.unit_cost) : undefined,
      })),
    });
  };

  const columns = [
    { key: 'number', header: 'Reference', render: (r: any) =>
      <span className="font-mono text-sm font-bold text-violet-600">{r.number || r.id?.slice(0,8)}</span> },
    { key: 'date', header: 'Date', render: (r: any) =>
      <span className="text-gray-500 text-sm">{new Date(r.adjustment_date || r.created_at).toLocaleDateString('en-PK', { day:'numeric', month:'short', year:'numeric' })}</span> },
    { key: 'reason', header: 'Reason', render: (r: any) => {
      const label = REASON_OPTS.find(x => x.value === r.reason)?.label || r.reason || '—';
      return <span className="text-sm text-gray-700 capitalize">{label}</span>;
    }},
    { key: 'notes', header: 'Notes', render: (r: any) => <span className="text-gray-400 text-sm">{r.notes || '—'}</span> },
    { key: 'status', header: 'Status', render: (r: any) =>
      <span className="px-2 py-0.5 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-700 capitalize">{r.status || 'posted'}</span> },
  ];

  return (
    <div className="space-y-4">
      <PageHeader
        title="Stock Adjustments"
        subtitle={`${data?.total || 0} adjustments — use this to add opening stock or fix discrepancies`}
        actions={<Button onClick={() => setModal(true)} icon={<Plus className="h-4 w-4" />}>New Adjustment</Button>}
      />

      <DataTable columns={columns} data={data?.items || []} isLoading={isLoading}
        emptyMessage="No adjustments yet. Add opening stock here." emptyIcon={<Package className="h-10 w-10" />} />
      <Pagination page={page} totalPages={data?.pages || 1} total={data?.total} onPageChange={setPage} />

      <Modal open={modal} onClose={() => setModal(false)} title="New Stock Adjustment"
        subtitle="Enter the actual quantity on hand — system will calculate the difference" size="xl">
        <form onSubmit={handleSubmit} className="space-y-5">

          {/* Warehouse + Reason */}
          <div className="grid grid-cols-2 gap-4">
            <FormField label="Warehouse" required>
              <Select value={warehouse_id} onChange={e => setWarehouse(e.target.value)}
                options={warehouseOpts} placeholder="Select warehouse" required />
            </FormField>
            <FormField label="Reason" required>
              <Select value={reason} onChange={e => setReason(e.target.value)} options={REASON_OPTS} />
            </FormField>
          </div>

          {/* Items */}
          <div>
            <div className="flex justify-between items-center mb-3">
              <h3 className="text-sm font-bold text-gray-800">Products</h3>
              <button type="button" onClick={() => setItems(p => [...p, { ...emptyItem }])}
                className="text-xs text-violet-600 hover:text-violet-700 font-semibold flex items-center gap-1">
                <Plus className="h-3.5 w-3.5" /> Add Product
              </button>
            </div>

            {/* Header */}
            <div className="grid grid-cols-12 gap-2 px-3 text-xs font-semibold text-gray-400 uppercase tracking-wide mb-1">
              <div className="col-span-5">Product</div>
              <div className="col-span-3">Quantity (actual count)</div>
              <div className="col-span-3">Unit Cost (optional)</div>
              <div className="col-span-1" />
            </div>

            <div className="space-y-2">
              {items.map((item, i) => (
                <div key={i} className="grid grid-cols-12 gap-2 items-center bg-gray-50 p-2.5 rounded-xl border border-gray-100">
                  <div className="col-span-5">
                    <Select value={item.product_id}
                      onChange={e => updateItem(i, 'product_id', e.target.value)}
                      options={productOpts} placeholder="Select product" />
                  </div>
                  <div className="col-span-3">
                    <Input type="number" min="0" step="1" value={item.quantity_actual}
                      onChange={e => updateItem(i, 'quantity_actual', e.target.value)}
                      placeholder="e.g. 500" />
                  </div>
                  <div className="col-span-3">
                    <Input type="number" min="0" step="0.01" value={item.unit_cost}
                      onChange={e => updateItem(i, 'unit_cost', e.target.value)}
                      placeholder="PKR cost" />
                  </div>
                  <div className="col-span-1 flex justify-end">
                    {items.length > 1 && (
                      <button type="button" onClick={() => setItems(p => p.filter((_, j) => j !== i))}
                        className="text-red-400 hover:text-red-600 p-1 rounded">
                        <XCircle className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <FormField label="Notes">
            <Textarea value={notes} onChange={e => setNotes(e.target.value)}
              placeholder="e.g. Opening stock entry for June 2025" />
          </FormField>

          <div className="flex justify-end gap-3 pt-2 border-t border-gray-100">
            <Button type="button" variant="secondary" onClick={() => setModal(false)}>Cancel</Button>
            <Button type="submit" loading={create.isPending}>Post Adjustment</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

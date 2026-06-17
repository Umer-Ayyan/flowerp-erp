'use client';

import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { api } from '@/lib/api';
import { PageHeader } from '@/components/ui/PageHeader';
import { DataTable } from '@/components/ui/DataTable';
import { Pagination } from '@/components/ui/Pagination';
import { Modal } from '@/components/ui/Modal';
import { FormField, Input, Select, Textarea } from '@/components/ui/FormField';
import { formatCurrency } from '@/lib/utils';
import { Plus, Search, Eye, CheckCircle, XCircle, Truck } from 'lucide-react';
import toast from 'react-hot-toast';

const STATUS_COLORS: Record<string, string> = {
  draft: 'bg-gray-100 text-gray-600',
  confirmed: 'bg-blue-100 text-blue-700',
  processing: 'bg-yellow-100 text-yellow-700',
  shipped: 'bg-purple-100 text-purple-700',
  delivered: 'bg-green-100 text-green-700',
  cancelled: 'bg-red-100 text-red-600',
};

export default function SalesOrdersPage() {
  const router = useRouter();
  const qc = useQueryClient();
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [createModal, setCreateModal] = useState(false);
  const [orderItems, setOrderItems] = useState([{ product_id: '', quantity: 1, unit_price: 0 }]);
  const [form, setForm] = useState({ customer_id: '', notes: '', delivery_date: '' });

  const { data, isLoading } = useQuery({
    queryKey: ['sales-orders', page, search, statusFilter],
    queryFn: () => api.get(`/sales/orders?page=${page}&page_size=20&search=${search}${statusFilter ? `&status=${statusFilter}` : ''}`).then(r => r.data),
  });

  const { data: customers } = useQuery({
    queryKey: ['customers-list'],
    queryFn: () => api.get('/sales/customers?page_size=100').then(r => r.data),
  });

  const { data: products } = useQuery({
    queryKey: ['products-list'],
    queryFn: () => api.get('/inventory/products?page_size=200').then(r => r.data),
  });

  const createOrder = useMutation({
    mutationFn: (payload: any) => api.post('/sales/orders', payload),
    onSuccess: (res) => {
      qc.invalidateQueries({ queryKey: ['sales-orders'] });
      toast.success('Order created successfully');
      setCreateModal(false);
      router.push(`/sales/orders/${res.data.id}`);
    },
    onError: (e: any) => toast.error(e?.response?.data?.detail || 'Failed to create order'),
  });

  const updateStatus = useMutation({
    mutationFn: ({ id, status }: { id: string; status: string }) =>
      api.patch(`/sales/orders/${id}/status`, { status }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['sales-orders'] }); toast.success('Status updated'); },
    onError: () => toast.error('Failed to update status'),
  });

  const addItem = () => setOrderItems(p => [...p, { product_id: '', quantity: 1, unit_price: 0 }]);
  const removeItem = (i: number) => setOrderItems(p => p.filter((_, idx) => idx !== i));
  const updateItem = (i: number, k: string, v: any) => setOrderItems(p => p.map((item, idx) => idx === i ? { ...item, [k]: v } : item));

  const handleProductSelect = (i: number, productId: string) => {
    const product = (products?.items || []).find((p: any) => p.id === productId);
    updateItem(i, 'product_id', productId);
    if (product) updateItem(i, 'unit_price', product.sale_price);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const items = orderItems.filter(i => i.product_id);
    if (!items.length) { toast.error('Add at least one product'); return; }
    createOrder.mutate({ ...form, items });
  };

  const customerOptions = (customers?.items || []).map((c: any) => ({ value: c.id, label: `${c.name} (${c.phone || c.email || ''})` }));
  const productOptions = (products?.items || []).map((p: any) => ({ value: p.id, label: `${p.name} — ${formatCurrency(p.sale_price)}` }));
  const orderTotal = orderItems.reduce((sum, i) => sum + (i.quantity * i.unit_price), 0);

  const columns = [
    { key: 'order_number', header: 'Order #', render: (r: any) => <span className="font-mono font-semibold text-blue-600">{r.order_number}</span> },
    { key: 'customer', header: 'Customer', render: (r: any) => (
      <div><p className="font-medium">{r.customer?.name || '—'}</p><p className="text-xs text-gray-400">{r.customer?.phone || ''}</p></div>
    )},
    { key: 'status', header: 'Status', render: (r: any) => (
      <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium capitalize ${STATUS_COLORS[r.status] || ''}`}>{r.status}</span>
    )},
    { key: 'total_amount', header: 'Total', render: (r: any) => <span className="font-semibold">{formatCurrency(r.total_amount)}</span> },
    { key: 'order_date', header: 'Date', render: (r: any) => new Date(r.order_date || r.created_at).toLocaleDateString('en-PK') },
    { key: 'actions', header: '', render: (r: any) => (
      <div className="flex gap-1 justify-end" onClick={(e: any) => e.stopPropagation()}>
        <button onClick={() => router.push(`/sales/orders/${r.id}`)} className="p-1.5 hover:bg-blue-50 text-blue-600 rounded-lg" title="View"><Eye className="h-4 w-4" /></button>
        {r.status === 'draft' && <button onClick={() => updateStatus.mutate({ id: r.id, status: 'confirmed' })} className="p-1.5 hover:bg-green-50 text-green-600 rounded-lg" title="Confirm"><CheckCircle className="h-4 w-4" /></button>}
        {r.status === 'confirmed' && <button onClick={() => updateStatus.mutate({ id: r.id, status: 'shipped' })} className="p-1.5 hover:bg-purple-50 text-purple-600 rounded-lg" title="Ship"><Truck className="h-4 w-4" /></button>}
        {['draft','confirmed'].includes(r.status) && <button onClick={() => updateStatus.mutate({ id: r.id, status: 'cancelled' })} className="p-1.5 hover:bg-red-50 text-red-500 rounded-lg" title="Cancel"><XCircle className="h-4 w-4" /></button>}
      </div>
    )},
  ];

  return (
    <div className="space-y-4">
      <PageHeader
        title="Sales Orders"
        subtitle={`${data?.total || 0} total orders`}
        actions={
          <button onClick={() => setCreateModal(true)} className="flex items-center gap-2 bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 text-sm font-medium">
            <Plus className="h-4 w-4" /> New Order
          </button>
        }
      />
      <div className="flex gap-3">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
          <input value={search} onChange={e => { setSearch(e.target.value); setPage(1); }} placeholder="Search orders..."
            className="w-full pl-9 pr-4 py-2 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
        </div>
        <select value={statusFilter} onChange={e => setStatusFilter(e.target.value)}
          className="px-3 py-2 border border-gray-200 rounded-lg text-sm bg-white focus:outline-none focus:ring-2 focus:ring-blue-500">
          <option value="">All Status</option>
          {['draft','confirmed','processing','shipped','delivered','cancelled'].map(s => (
            <option key={s} value={s}>{s.charAt(0).toUpperCase() + s.slice(1)}</option>
          ))}
        </select>
      </div>
      <DataTable columns={columns} data={data?.items || []} isLoading={isLoading} onRowClick={(r) => router.push(`/sales/orders/${(r as any).id}`)} />
      <Pagination page={page} totalPages={data?.pages || 1} total={data?.total} onPageChange={setPage} />

      <Modal open={createModal} onClose={() => setCreateModal(false)} title="New Sales Order" size="xl">
        <form onSubmit={handleSubmit} className="space-y-5">
          <div className="grid grid-cols-2 gap-4">
            <FormField label="Customer" required>
              <Select value={form.customer_id} onChange={e => setForm(p => ({ ...p, customer_id: e.target.value }))} options={customerOptions} placeholder="Select customer" required />
            </FormField>
            <FormField label="Delivery Date">
              <Input type="date" value={form.delivery_date} onChange={e => setForm(p => ({ ...p, delivery_date: e.target.value }))} />
            </FormField>
          </div>
          <div>
            <div className="flex justify-between items-center mb-2">
              <h3 className="text-sm font-semibold text-gray-700">Order Items</h3>
              <button type="button" onClick={addItem} className="text-xs text-blue-600 hover:text-blue-700 font-medium">+ Add Item</button>
            </div>
            <div className="space-y-2">
              {orderItems.map((item, i) => (
                <div key={i} className="grid grid-cols-12 gap-2 items-center bg-gray-50 p-3 rounded-lg">
                  <div className="col-span-5">
                    <Select value={item.product_id} onChange={e => handleProductSelect(i, e.target.value)} options={productOptions} placeholder="Select product" />
                  </div>
                  <div className="col-span-2">
                    <Input type="number" min="1" value={item.quantity} onChange={e => updateItem(i, 'quantity', parseInt(e.target.value))} placeholder="Qty" />
                  </div>
                  <div className="col-span-3">
                    <Input type="number" step="0.01" value={item.unit_price} onChange={e => updateItem(i, 'unit_price', parseFloat(e.target.value))} placeholder="Price" />
                  </div>
                  <div className="col-span-1 text-sm font-medium text-right">{formatCurrency(item.quantity * item.unit_price)}</div>
                  <div className="col-span-1 text-right">
                    {orderItems.length > 1 && <button type="button" onClick={() => removeItem(i)} className="text-red-400 hover:text-red-600 text-xs">✕</button>}
                  </div>
                </div>
              ))}
            </div>
            <div className="mt-2 text-right">
              <span className="text-sm text-gray-500">Total: </span>
              <span className="text-lg font-bold text-gray-900">{formatCurrency(orderTotal)}</span>
            </div>
          </div>
          <FormField label="Notes">
            <Textarea value={form.notes} onChange={e => setForm(p => ({ ...p, notes: e.target.value }))} placeholder="Order notes..." />
          </FormField>
          <div className="flex justify-end gap-3 pt-2">
            <button type="button" onClick={() => setCreateModal(false)} className="px-4 py-2 text-sm border border-gray-300 rounded-lg hover:bg-gray-50">Cancel</button>
            <button type="submit" disabled={createOrder.isPending} className="px-4 py-2 text-sm bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50">
              {createOrder.isPending ? 'Creating...' : 'Create Order'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

'use client';

import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { api, getErrorMessage } from '@/lib/api';
import { PageHeader } from '@/components/ui/PageHeader';
import { DataTable } from '@/components/ui/DataTable';
import { Pagination } from '@/components/ui/Pagination';
import { Modal } from '@/components/ui/Modal';
import { FormField, Input, Select, Textarea } from '@/components/ui/FormField';
import { Button } from '@/components/ui/Button';
import { formatCurrency } from '@/lib/utils';
import { motion } from 'framer-motion';
import { Plus, Search, Eye, CheckCircle, XCircle, Truck, Package, ClipboardList } from 'lucide-react';
import toast from 'react-hot-toast';

const STATUS_COLORS: Record<string, string> = {
  draft:      'bg-gray-100 text-gray-600',
  confirmed:  'bg-blue-100 text-blue-700',
  approved:   'bg-indigo-100 text-indigo-700',
  processing: 'bg-yellow-100 text-yellow-700',
  dispatched: 'bg-purple-100 text-purple-700',
  delivered:  'bg-emerald-100 text-emerald-700',
  invoiced:   'bg-teal-100 text-teal-700',
  cancelled:  'bg-red-100 text-red-600',
};

const STATUSES = ['draft','confirmed','approved','processing','dispatched','delivered','invoiced','cancelled'];

export default function SalesOrdersPage() {
  const router = useRouter();
  const qc = useQueryClient();
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [createModal, setCreateModal] = useState(false);
  const [orderItems, setOrderItems] = useState([{ product_id: '', quantity_ordered: 1, unit_price: 0, discount_percent: 0, tax_percent: 17 }]);
  const [form, setForm] = useState({
    customer_id: '',
    warehouse_id: '',
    order_date: new Date().toISOString().split('T')[0],
    expected_delivery_date: '',
    notes: '',
    freight_charges: 0,
    discount_percent: 0,
  });

  const { data, isLoading } = useQuery({
    queryKey: ['sales-orders', page, search, statusFilter],
    queryFn: () => api.get(`/sales/orders?page=${page}&page_size=20&search=${search}${statusFilter ? `&status=${statusFilter}` : ''}`).then(r => r.data),
  });

  const { data: customers } = useQuery({
    queryKey: ['customers-list'],
    queryFn: () => api.get('/sales/customers?page_size=200').then(r => r.data),
  });

  const { data: products } = useQuery({
    queryKey: ['products-list'],
    queryFn: () => api.get('/inventory/products?page_size=200').then(r => r.data),
  });

  const { data: warehouses } = useQuery({
    queryKey: ['warehouses-list'],
    queryFn: () => api.get('/inventory/warehouses').then(r => r.data),
  });

  const createOrder = useMutation({
    mutationFn: (payload: any) => api.post('/sales/orders', payload),
    onSuccess: (res) => {
      qc.invalidateQueries({ queryKey: ['sales-orders'] });
      toast.success('Order created!');
      setCreateModal(false);
      router.push(`/sales/orders/${res.data.id}`);
    },
    onError: (e: any) => toast.error(getErrorMessage(e)),
  });

  const updateStatus = useMutation({
    mutationFn: ({ id, action }: { id: string; action: string }) =>
      api.post(`/sales/orders/${id}/${action}`),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['sales-orders'] }); toast.success('Status updated'); },
    onError: (e: any) => toast.error(getErrorMessage(e)),
  });

  const addItem = () => setOrderItems(p => [...p, { product_id: '', quantity_ordered: 1, unit_price: 0, discount_percent: 0, tax_percent: 17 }]);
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
    if (!form.warehouse_id) { toast.error('Select a warehouse'); return; }
    createOrder.mutate({
      customer_id: form.customer_id,
      warehouse_id: form.warehouse_id,
      order_date: form.order_date,
      expected_delivery_date: form.expected_delivery_date || undefined,
      notes: form.notes || undefined,
      freight_charges: form.freight_charges || 0,
      discount_percent: form.discount_percent || 0,
      items: items.map(i => ({
        product_id: i.product_id,
        quantity_ordered: Number(i.quantity_ordered),
        unit_price: Number(i.unit_price),
        discount_percent: Number(i.discount_percent) || 0,
        tax_percent: Number(i.tax_percent) || 0,
      })),
    });
  };

  const customerOptions = (customers?.items || []).map((c: any) => ({ value: c.id, label: `${c.name}${c.phone ? ` · ${c.phone}` : ''}` }));
  const productOptions = (products?.items || []).map((p: any) => ({ value: p.id, label: `${p.name} — PKR ${Number(p.sale_price).toLocaleString()}` }));
  const warehouseOptions = (warehouses?.items || warehouses || []).map((w: any) => ({ value: w.id, label: w.name }));

  const orderTotal = orderItems.reduce((sum, i) => {
    const line = i.quantity_ordered * i.unit_price;
    const disc = line * ((i.discount_percent || 0) / 100);
    const tax = (line - disc) * ((i.tax_percent || 0) / 100);
    return sum + line - disc + tax;
  }, 0);

  const columns = [
    { key: 'order_number', header: 'Order #', render: (r: any) => (
      <span className="font-mono text-sm font-bold text-violet-600">{r.order_number}</span>
    )},
    { key: 'customer', header: 'Customer', render: (r: any) => (
      <div>
        <p className="font-semibold text-gray-900">{r.customer_name || r.customer?.name || '—'}</p>
        <p className="text-xs text-gray-400">{r.customer?.phone || ''}</p>
      </div>
    )},
    { key: 'status', header: 'Status', render: (r: any) => (
      <span className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold capitalize ${STATUS_COLORS[r.status] || 'bg-gray-100 text-gray-600'}`}>
        {r.status}
      </span>
    )},
    { key: 'total_amount', header: 'Amount', render: (r: any) => (
      <span className="font-bold text-gray-900">PKR {Number(r.total_amount || 0).toLocaleString()}</span>
    )},
    { key: 'order_date', header: 'Date', render: (r: any) => (
      <span className="text-gray-500 text-sm">{new Date(r.order_date || r.created_at).toLocaleDateString('en-PK', { day: 'numeric', month: 'short', year: 'numeric' })}</span>
    )},
    { key: 'actions', header: '', render: (r: any) => (
      <div className="flex gap-1 justify-end" onClick={(e: any) => e.stopPropagation()}>
        <button onClick={() => router.push(`/sales/orders/${r.id}`)} className="p-1.5 hover:bg-violet-50 text-violet-600 rounded-lg transition-colors"><Eye className="h-4 w-4" /></button>
        {r.status === 'draft' && <button onClick={() => updateStatus.mutate({ id: r.id, action: 'confirm' })} className="p-1.5 hover:bg-emerald-50 text-emerald-600 rounded-lg transition-colors" title="Confirm"><CheckCircle className="h-4 w-4" /></button>}
        {r.status === 'confirmed' && <button onClick={() => updateStatus.mutate({ id: r.id, action: 'approve' })} className="p-1.5 hover:bg-indigo-50 text-indigo-600 rounded-lg transition-colors" title="Approve"><CheckCircle className="h-4 w-4" /></button>}
        {r.status === 'approved' && <button onClick={() => updateStatus.mutate({ id: r.id, action: 'start-picking' })} className="p-1.5 hover:bg-orange-50 text-orange-500 rounded-lg transition-colors" title="Start Picking"><Package className="h-4 w-4" /></button>}
        {['confirmed','approved'].includes(r.status) && (
          <button
            onClick={async () => {
              try {
                const res = await api.post('/inventory/picking', { sales_order_id: r.id });
                toast.success('Pick list created!');
                router.push(`/inventory/picking/${res.data.id}`);
              } catch { toast.error('Failed to create pick list'); }
            }}
            className="p-1.5 hover:bg-violet-50 text-violet-500 rounded-lg transition-colors"
            title="Generate Pick List"
          ><ClipboardList className="h-4 w-4" /></button>
        )}
        {r.status === 'picked' && <button onClick={() => updateStatus.mutate({ id: r.id, action: 'dispatch' })} className="p-1.5 hover:bg-purple-50 text-purple-600 rounded-lg transition-colors" title="Dispatch"><Truck className="h-4 w-4" /></button>}
        {['draft','confirmed','approved'].includes(r.status) && <button onClick={() => updateStatus.mutate({ id: r.id, action: 'cancel' })} className="p-1.5 hover:bg-red-50 text-red-500 rounded-lg transition-colors" title="Cancel"><XCircle className="h-4 w-4" /></button>}
      </div>
    )},
  ];

  return (
    <div className="space-y-5">
      <PageHeader
        title="Sales Orders"
        subtitle={`${data?.total || 0} total orders`}
        actions={<Button onClick={() => setCreateModal(true)} icon={<Plus className="h-4 w-4" />}>New Order</Button>}
      />

      <div className="flex gap-3">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
          <input value={search} onChange={e => { setSearch(e.target.value); setPage(1); }} placeholder="Search orders..."
            className="w-full pl-9 pr-4 py-2 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-violet-500" />
        </div>
        <select value={statusFilter} onChange={e => setStatusFilter(e.target.value)}
          className="px-3 py-2 border border-gray-200 rounded-lg text-sm bg-white focus:outline-none focus:ring-2 focus:ring-violet-500">
          <option value="">All Status</option>
          {STATUSES.map(s => <option key={s} value={s}>{s.charAt(0).toUpperCase() + s.slice(1)}</option>)}
        </select>
      </div>

      <DataTable columns={columns} data={data?.items || []} isLoading={isLoading}
        onRowClick={(r) => router.push(`/sales/orders/${(r as any).id}`)}
        emptyMessage="No orders yet" emptyIcon={<Package className="h-10 w-10" />}
      />
      <Pagination page={page} totalPages={data?.pages || 1} total={data?.total} onPageChange={setPage} />

      {/* Create Order Modal */}
      <Modal open={createModal} onClose={() => setCreateModal(false)} title="New Sales Order" subtitle="Fill in the details to create a new order" size="xl">
        <form onSubmit={handleSubmit} className="space-y-5">
          {/* Customer + Warehouse + Dates */}
          <div className="grid grid-cols-2 gap-4">
            <FormField label="Customer" required>
              <Select value={form.customer_id} onChange={e => setForm(p => ({ ...p, customer_id: e.target.value }))}
                options={customerOptions} placeholder="Select customer" required />
            </FormField>
            <FormField label="Warehouse" required>
              <Select value={form.warehouse_id} onChange={e => setForm(p => ({ ...p, warehouse_id: e.target.value }))}
                options={warehouseOptions} placeholder="Select warehouse" required />
            </FormField>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <FormField label="Order Date" required>
              <Input type="date" value={form.order_date} onChange={e => setForm(p => ({ ...p, order_date: e.target.value }))} required />
            </FormField>
            <FormField label="Expected Delivery">
              <Input type="date" value={form.expected_delivery_date} onChange={e => setForm(p => ({ ...p, expected_delivery_date: e.target.value }))} />
            </FormField>
          </div>

          {/* Order Items */}
          <div>
            <div className="flex justify-between items-center mb-3">
              <h3 className="text-sm font-bold text-gray-800">Order Items</h3>
              <button type="button" onClick={addItem} className="text-xs text-violet-600 hover:text-violet-700 font-semibold flex items-center gap-1">
                <Plus className="h-3.5 w-3.5" /> Add Item
              </button>
            </div>
            <div className="space-y-2">
              {/* Header */}
              <div className="grid grid-cols-12 gap-2 px-3 text-xs font-semibold text-gray-400 uppercase tracking-wide">
                <div className="col-span-5">Product</div>
                <div className="col-span-2">Qty</div>
                <div className="col-span-2">Price</div>
                <div className="col-span-1">Tax%</div>
                <div className="col-span-1 text-right">Total</div>
                <div className="col-span-1" />
              </div>
              {orderItems.map((item, i) => (
                <motion.div key={i} initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }}
                  className="grid grid-cols-12 gap-2 items-center bg-gray-50 p-2.5 rounded-xl border border-gray-100">
                  <div className="col-span-5">
                    <Select value={item.product_id} onChange={e => handleProductSelect(i, e.target.value)}
                      options={productOptions} placeholder="Select product" />
                  </div>
                  <div className="col-span-2">
                    <Input type="number" min="1" value={item.quantity_ordered}
                      onChange={e => updateItem(i, 'quantity_ordered', e.target.value)} placeholder="Qty" />
                  </div>
                  <div className="col-span-2">
                    <Input type="number" step="0.01" value={item.unit_price}
                      onChange={e => updateItem(i, 'unit_price', e.target.value)} placeholder="Price" />
                  </div>
                  <div className="col-span-1">
                    <Input type="number" value={item.tax_percent}
                      onChange={e => updateItem(i, 'tax_percent', e.target.value)} placeholder="17" />
                  </div>
                  <div className="col-span-1 text-sm font-bold text-gray-700 text-right">
                    {Number(item.quantity_ordered * item.unit_price).toLocaleString()}
                  </div>
                  <div className="col-span-1 flex justify-end">
                    {orderItems.length > 1 && (
                      <button type="button" onClick={() => removeItem(i)} className="text-red-400 hover:text-red-600 p-1 rounded">
                        <XCircle className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                </motion.div>
              ))}
            </div>

            {/* Totals */}
            <div className="mt-3 pt-3 border-t border-gray-100 flex justify-end">
              <div className="text-right space-y-1">
                <div className="flex justify-between gap-8 text-sm text-gray-500">
                  <span>Subtotal</span>
                  <span>PKR {orderTotal.toLocaleString(undefined, { maximumFractionDigits: 0 })}</span>
                </div>
                <div className="flex justify-between gap-8 text-base font-bold text-gray-900">
                  <span>Total</span>
                  <span className="text-violet-600">PKR {orderTotal.toLocaleString(undefined, { maximumFractionDigits: 0 })}</span>
                </div>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <FormField label="Freight Charges">
              <Input type="number" step="0.01" value={form.freight_charges}
                onChange={e => setForm(p => ({ ...p, freight_charges: parseFloat(e.target.value) || 0 }))} placeholder="0" />
            </FormField>
            <FormField label="Discount %">
              <Input type="number" step="0.01" value={form.discount_percent}
                onChange={e => setForm(p => ({ ...p, discount_percent: parseFloat(e.target.value) || 0 }))} placeholder="0" />
            </FormField>
          </div>

          <FormField label="Notes">
            <Textarea value={form.notes} onChange={e => setForm(p => ({ ...p, notes: e.target.value }))} placeholder="Order notes, special instructions..." />
          </FormField>

          <div className="flex justify-end gap-3 pt-2 border-t border-gray-100">
            <Button type="button" variant="secondary" onClick={() => setCreateModal(false)}>Cancel</Button>
            <Button type="submit" loading={createOrder.isPending}>Create Order</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

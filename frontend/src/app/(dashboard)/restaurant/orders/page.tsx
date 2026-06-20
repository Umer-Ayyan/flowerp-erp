'use client';

import { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api, getErrorMessage } from '@/lib/api';
import { PageHeader } from '@/components/ui/PageHeader';
import { Modal } from '@/components/ui/Modal';
import { FormField, Input, Select, Textarea } from '@/components/ui/FormField';
import { Button } from '@/components/ui/Button';
import { Plus, Minus, Trash2, Receipt, Search, X, Printer } from 'lucide-react';
import toast from 'react-hot-toast';
import { printKOT, printReceipt, getPrinterSettings } from '@/lib/print';

const STATUS_COLORS: Record<string, string> = {
  pending: 'bg-gray-100 text-gray-600',
  confirmed: 'bg-blue-100 text-blue-700',
  preparing: 'bg-yellow-100 text-yellow-700',
  ready: 'bg-purple-100 text-purple-700',
  served: 'bg-indigo-100 text-indigo-700',
  paid: 'bg-green-100 text-green-700',
  cancelled: 'bg-red-100 text-red-600',
};

const STATUS_FLOW: Record<string, string[]> = {
  confirmed: ['preparing', 'cancelled'],
  preparing: ['ready', 'cancelled'],
  ready: ['served', 'cancelled'],
  served: ['paid', 'cancelled'],
  paid: [],
  cancelled: [],
};

export default function OrdersPage() {
  const qc = useQueryClient();
  const [posModal, setPosModal] = useState(false);
  const [payModal, setPayModal] = useState<any>(null);
  const [statusModal, setStatusModal] = useState<any>(null);
  const [newStatus, setNewStatus] = useState('');
  const [payMethod, setPayMethod] = useState('cash');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [typeFilter, setTypeFilter] = useState('');

  // POS state
  const [orderType, setOrderType] = useState('dine_in');
  const [tableId, setTableId] = useState('');
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [deliveryAddress, setDeliveryAddress] = useState('');
  const [waiter, setWaiter] = useState('');
  const [notes, setNotes] = useState('');
  const [discountPct, setDiscountPct] = useState('0');
  const [cart, setCart] = useState<any[]>([]);
  const [menuSearch, setMenuSearch] = useState('');
  const [activeCat, setActiveCat] = useState('');

  const { data: orders, isLoading } = useQuery({
    queryKey: ['restaurant-orders', statusFilter, typeFilter],
    queryFn: () => api.get(`/restaurant/orders?limit=100${statusFilter ? `&status=${statusFilter}` : ''}${typeFilter ? `&order_type=${typeFilter}` : ''}`).then(r => r.data),
    refetchInterval: 30000,
  });

  const { data: tables } = useQuery({ queryKey: ['restaurant-tables'], queryFn: () => api.get('/restaurant/tables').then(r => r.data) });
  const { data: categories } = useQuery({ queryKey: ['menu-categories'], queryFn: () => api.get('/restaurant/menu/categories').then(r => r.data) });
  const { data: menuItems } = useQuery({ queryKey: ['menu-items-all'], queryFn: () => api.get('/restaurant/menu/items?available_only=true').then(r => r.data) });

  const createOrder = useMutation({
    mutationFn: (p: any) => api.post('/restaurant/orders', p),
    onSuccess: async (res) => {
      qc.invalidateQueries({ queryKey: ['restaurant-orders'] });
      qc.invalidateQueries({ queryKey: ['restaurant-tables'] });
      toast.success('Order created!');
      setPosModal(false);

      // Auto-print KOT if enabled
      const printerSettings = getPrinterSettings();
      if (printerSettings.autoPrintKOT) {
        const order = res.data;
        const table = (tables || []).find((t: any) => t.id === order.table_id);
        await printKOT(order, table?.table_no);
      }

      resetPOS();
    },
    onError: (e: any) => toast.error(getErrorMessage(e)),
  });

  const updateStatus = useMutation({
    mutationFn: ({ id, status, ...rest }: any) => api.put(`/restaurant/orders/${id}/status`, { status, ...rest }),
    onSuccess: async (res, vars) => {
      qc.invalidateQueries({ queryKey: ['restaurant-orders'] });
      qc.invalidateQueries({ queryKey: ['restaurant-tables'] });
      toast.success('Updated');

      // Auto-print receipt on payment if enabled
      if (vars.status === 'paid') {
        const printerSettings = getPrinterSettings();
        if (printerSettings.autoPrintReceipt) {
          const order = res.data;
          const table = (tables || []).find((t: any) => t.id === order.table_id);
          await printReceipt(order, table?.table_no);
        }
      }

      setStatusModal(null);
      setPayModal(null);
    },
    onError: (e: any) => toast.error(getErrorMessage(e)),
  });

  const resetPOS = () => {
    setCart([]); setOrderType('dine_in'); setTableId(''); setCustomerName('');
    setCustomerPhone(''); setDeliveryAddress(''); setWaiter(''); setNotes(''); setDiscountPct('0');
  };

  const addToCart = (item: any) => {
    setCart(prev => {
      const existing = prev.find(c => c.menu_item_id === item.id);
      if (existing) return prev.map(c => c.menu_item_id === item.id ? { ...c, qty: c.qty + 1 } : c);
      return [...prev, { menu_item_id: item.id, item_name: item.name, qty: 1, unit_price: item.price, tax_rate: item.tax_rate || 0, notes: '' }];
    });
  };

  const updateQty = (idx: number, qty: number) => {
    if (qty <= 0) setCart(prev => prev.filter((_, i) => i !== idx));
    else setCart(prev => prev.map((c, i) => i === idx ? { ...c, qty } : c));
  };

  const subtotal = cart.reduce((s, c) => s + c.qty * c.unit_price, 0);
  const discAmt = subtotal * (parseFloat(discountPct) / 100);
  const tax = cart.reduce((s, c) => s + c.qty * c.unit_price * (c.tax_rate / 100), 0);
  const total = subtotal - discAmt + tax;

  const filteredMenu = (menuItems || []).filter((i: any) =>
    (!activeCat || i.category_id === activeCat) &&
    (!menuSearch || i.name.toLowerCase().includes(menuSearch.toLowerCase()))
  );

  const orderList = (orders || []).filter((o: any) =>
    !search || o.order_no.toLowerCase().includes(search.toLowerCase()) || (o.customer_name || '').toLowerCase().includes(search.toLowerCase())
  );

  const handlePlaceOrder = () => {
    if (!cart.length) return toast.error('Add at least one item');
    createOrder.mutate({
      order_type: orderType,
      table_id: tableId || null,
      customer_name: customerName || null,
      customer_phone: customerPhone || null,
      delivery_address: deliveryAddress || null,
      waiter: waiter || null,
      notes: notes || null,
      discount_pct: parseFloat(discountPct) || 0,
      items: cart,
    });
  };

  return (
    <div className="p-6 space-y-6">
      <PageHeader
        title="Orders"
        subtitle="Manage restaurant orders"
        action={<Button onClick={() => setPosModal(true)}><Plus size={16} className="mr-1" /> New Order</Button>}
      />

      {/* Filters */}
      <div className="flex gap-3 flex-wrap">
        <div className="relative">
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
          <input className="pl-9 pr-4 py-2 border rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" placeholder="Search orders..." value={search} onChange={e => setSearch(e.target.value)} />
        </div>
        <select className="px-3 py-2 border rounded-lg text-sm" value={statusFilter} onChange={e => setStatusFilter(e.target.value)}>
          <option value="">All Status</option>
          {['pending','confirmed','preparing','ready','served','paid','cancelled'].map(s => <option key={s} value={s}>{s}</option>)}
        </select>
        <select className="px-3 py-2 border rounded-lg text-sm" value={typeFilter} onChange={e => setTypeFilter(e.target.value)}>
          <option value="">All Types</option>
          <option value="dine_in">Dine In</option>
          <option value="takeaway">Takeaway</option>
          <option value="delivery">Delivery</option>
        </select>
      </div>

      {/* Orders Table */}
      <div className="bg-white rounded-xl border overflow-hidden">
        {isLoading ? <div className="text-center py-12 text-gray-400">Loading...</div> :
          orderList.length === 0 ? <div className="text-center py-12 text-gray-400">No orders found.</div> : (
          <table className="w-full text-sm">
            <thead className="bg-gray-50 border-b">
              <tr>{['Order No', 'Type', 'Table', 'Customer', 'Items', 'Total', 'Status', 'Time', 'Actions'].map(h => (
                <th key={h} className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase">{h}</th>
              ))}</tr>
            </thead>
            <tbody>
              {orderList.map((o: any) => (
                <tr key={o.id} className="border-b hover:bg-gray-50">
                  <td className="px-4 py-3 font-mono font-medium">{o.order_no}</td>
                  <td className="px-4 py-3 text-gray-600 capitalize">{o.order_type.replace('_', ' ')}</td>
                  <td className="px-4 py-3 text-gray-600">{o.table_id ? (tables || []).find((t: any) => t.id === o.table_id)?.table_no || '—' : '—'}</td>
                  <td className="px-4 py-3 text-gray-600">{o.customer_name || '—'}</td>
                  <td className="px-4 py-3 text-gray-600">{o.items?.length || 0}</td>
                  <td className="px-4 py-3 font-semibold">PKR {o.total.toLocaleString()}</td>
                  <td className="px-4 py-3">
                    <button
                      onClick={() => { if (STATUS_FLOW[o.status]?.length) { setStatusModal(o); setNewStatus(STATUS_FLOW[o.status][0]); } }}
                      className={`px-2 py-1 rounded-full text-xs font-medium ${STATUS_COLORS[o.status] || 'bg-gray-100 text-gray-600'} ${STATUS_FLOW[o.status]?.length ? 'cursor-pointer hover:opacity-80' : 'cursor-default'}`}
                    >{o.status}</button>
                  </td>
                  <td className="px-4 py-3 text-gray-400 text-xs">{new Date(o.created_at).toLocaleTimeString()}</td>
                  <td className="px-4 py-3">
                    <div className="flex gap-2">
                      {!['paid','cancelled'].includes(o.status) && (
                        <button onClick={() => setPayModal(o)} className="flex items-center gap-1 text-green-600 hover:text-green-800 text-xs font-medium">
                          <Receipt size={13} /> Bill
                        </button>
                      )}
                      <button
                        onClick={async () => {
                          const table = (tables || []).find((t: any) => t.id === o.table_id);
                          await printKOT(o, table?.table_no);
                        }}
                        className="flex items-center gap-1 text-blue-500 hover:text-blue-700 text-xs font-medium"
                        title="Reprint KOT"
                      >
                        <Printer size={13} /> KOT
                      </button>
                      {o.status === 'paid' && (
                        <button
                          onClick={async () => {
                            const table = (tables || []).find((t: any) => t.id === o.table_id);
                            await printReceipt(o, table?.table_no);
                          }}
                          className="flex items-center gap-1 text-purple-500 hover:text-purple-700 text-xs font-medium"
                          title="Reprint Receipt"
                        >
                          <Printer size={13} /> Receipt
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* POS Modal */}
      <Modal isOpen={posModal} onClose={() => { setPosModal(false); resetPOS(); }} title="New Order" size="xl">
        <div className="flex gap-4 h-[70vh]">
          {/* Left: Menu */}
          <div className="flex-1 flex flex-col overflow-hidden">
            <div className="flex gap-2 mb-3">
              <div className="relative flex-1">
                <Search size={14} className="absolute left-2 top-1/2 -translate-y-1/2 text-gray-400" />
                <input className="w-full pl-7 pr-3 py-1.5 border rounded-lg text-sm focus:outline-none" placeholder="Search menu..." value={menuSearch} onChange={e => setMenuSearch(e.target.value)} />
              </div>
            </div>
            {/* Category tabs */}
            <div className="flex gap-1 mb-3 overflow-x-auto pb-1">
              <button onClick={() => setActiveCat('')} className={`px-3 py-1 rounded-full text-xs font-medium whitespace-nowrap ${!activeCat ? 'bg-blue-600 text-white' : 'bg-gray-100 text-gray-600'}`}>All</button>
              {(categories || []).map((c: any) => (
                <button key={c.id} onClick={() => setActiveCat(c.id)} className={`px-3 py-1 rounded-full text-xs font-medium whitespace-nowrap ${activeCat === c.id ? 'bg-blue-600 text-white' : 'bg-gray-100 text-gray-600'}`}>{c.name}</button>
              ))}
            </div>
            {/* Menu grid */}
            <div className="flex-1 overflow-y-auto grid grid-cols-2 gap-2 content-start">
              {filteredMenu.map((item: any) => (
                <button key={item.id} onClick={() => addToCart(item)} className="text-left bg-white border rounded-lg p-3 hover:border-blue-400 hover:bg-blue-50 transition-colors">
                  <div className="text-sm font-medium text-gray-900 leading-tight">{item.name}</div>
                  <div className="text-sm font-bold text-blue-600 mt-1">PKR {item.price.toLocaleString()}</div>
                </button>
              ))}
            </div>
          </div>

          {/* Right: Cart + Order Info */}
          <div className="w-72 flex flex-col border-l pl-4">
            {/* Order type */}
            <div className="flex gap-1 mb-3">
              {['dine_in','takeaway','delivery'].map(t => (
                <button key={t} onClick={() => setOrderType(t)} className={`flex-1 py-1.5 rounded-lg text-xs font-medium capitalize transition-colors ${orderType === t ? 'bg-blue-600 text-white' : 'bg-gray-100 text-gray-600'}`}>{t.replace('_',' ')}</button>
              ))}
            </div>

            {orderType === 'dine_in' && (
              <Select value={tableId} onChange={e => setTableId(e.target.value)} className="mb-2 text-sm">
                <option value="">— Select Table —</option>
                {(tables || []).filter((t: any) => t.status === 'available').map((t: any) => (
                  <option key={t.id} value={t.id}>{t.table_no} ({t.capacity}p)</option>
                ))}
              </Select>
            )}
            {orderType !== 'dine_in' && (
              <Input className="mb-2 text-sm" placeholder="Customer Name" value={customerName} onChange={e => setCustomerName(e.target.value)} />
            )}
            {orderType === 'delivery' && (
              <Input className="mb-2 text-sm" placeholder="Delivery Address" value={deliveryAddress} onChange={e => setDeliveryAddress(e.target.value)} />
            )}

            {/* Cart */}
            <div className="flex-1 overflow-y-auto space-y-2 my-2">
              {cart.length === 0 ? (
                <p className="text-gray-400 text-sm text-center py-6">Tap items to add</p>
              ) : cart.map((item, idx) => (
                <div key={idx} className="flex items-center gap-2 bg-gray-50 rounded-lg p-2">
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-medium text-gray-900 truncate">{item.item_name}</p>
                    <p className="text-xs text-gray-500">PKR {item.unit_price.toLocaleString()}</p>
                  </div>
                  <div className="flex items-center gap-1">
                    <button onClick={() => updateQty(idx, item.qty - 1)} className="w-6 h-6 rounded-full bg-gray-200 flex items-center justify-center hover:bg-gray-300"><Minus size={10} /></button>
                    <span className="text-sm font-medium w-6 text-center">{item.qty}</span>
                    <button onClick={() => updateQty(idx, item.qty + 1)} className="w-6 h-6 rounded-full bg-gray-200 flex items-center justify-center hover:bg-gray-300"><Plus size={10} /></button>
                  </div>
                  <button onClick={() => setCart(prev => prev.filter((_, i) => i !== idx))} className="text-red-400"><Trash2 size={13} /></button>
                </div>
              ))}
            </div>

            {/* Totals */}
            <div className="border-t pt-3 space-y-2">
              <div className="flex items-center gap-2">
                <span className="text-xs text-gray-500">Discount %</span>
                <Input type="number" min="0" max="100" value={discountPct} onChange={e => setDiscountPct(e.target.value)} className="w-16 text-xs text-center py-1" />
              </div>
              <div className="space-y-1 text-sm">
                <div className="flex justify-between text-gray-600"><span>Subtotal</span><span>PKR {subtotal.toLocaleString()}</span></div>
                {discAmt > 0 && <div className="flex justify-between text-green-600"><span>Discount</span><span>-PKR {discAmt.toFixed(0)}</span></div>}
                {tax > 0 && <div className="flex justify-between text-gray-600"><span>Tax</span><span>PKR {tax.toFixed(0)}</span></div>}
                <div className="flex justify-between font-bold text-gray-900 text-base pt-1 border-t"><span>Total</span><span>PKR {total.toFixed(0)}</span></div>
              </div>
              <Button className="w-full" loading={createOrder.isPending} onClick={handlePlaceOrder}>
                Place Order
              </Button>
            </div>
          </div>
        </div>
      </Modal>

      {/* Status Update Modal */}
      <Modal isOpen={!!statusModal} onClose={() => setStatusModal(null)} title={`Update Order ${statusModal?.order_no}`} size="sm">
        {statusModal && (
          <div className="space-y-4">
            <Select value={newStatus} onChange={e => setNewStatus(e.target.value)}>
              {STATUS_FLOW[statusModal.status]?.map((s: string) => <option key={s} value={s}>{s}</option>)}
            </Select>
            <div className="flex justify-end gap-3">
              <Button variant="outline" onClick={() => setStatusModal(null)}>Cancel</Button>
              <Button loading={updateStatus.isPending} onClick={() => updateStatus.mutate({ id: statusModal.id, status: newStatus })}>Update</Button>
            </div>
          </div>
        )}
      </Modal>

      {/* Payment Modal */}
      <Modal isOpen={!!payModal} onClose={() => setPayModal(null)} title={`Bill — ${payModal?.order_no}`} size="sm">
        {payModal && (
          <div className="space-y-4">
            <div className="bg-gray-50 rounded-lg p-4 space-y-2 text-sm">
              {payModal.items?.map((i: any) => (
                <div key={i.id} className="flex justify-between">
                  <span className="text-gray-600">{i.item_name} × {i.qty}</span>
                  <span>PKR {i.line_total.toLocaleString()}</span>
                </div>
              ))}
              <div className="border-t pt-2 space-y-1">
                {payModal.discount_amount > 0 && <div className="flex justify-between text-green-600"><span>Discount</span><span>-PKR {payModal.discount_amount.toLocaleString()}</span></div>}
                {payModal.tax_amount > 0 && <div className="flex justify-between"><span>Tax</span><span>PKR {payModal.tax_amount.toLocaleString()}</span></div>}
                <div className="flex justify-between font-bold text-base"><span>Total</span><span>PKR {payModal.total.toLocaleString()}</span></div>
              </div>
            </div>
            <FormField label="Payment Method">
              <Select value={payMethod} onChange={e => setPayMethod(e.target.value)}>
                <option value="cash">Cash</option>
                <option value="card">Card</option>
                <option value="online">Online</option>
                <option value="split">Split</option>
              </Select>
            </FormField>
            <div className="flex justify-end gap-3">
              <Button variant="outline" onClick={() => setPayModal(null)}>Cancel</Button>
              <Button
                variant="outline"
                onClick={async () => {
                  const table = (tables || []).find((t: any) => t.id === payModal.table_id);
                  await printReceipt({ ...payModal, payment_method: payMethod, paid_at: new Date().toISOString() }, table?.table_no);
                }}
              >
                <Printer size={14} className="mr-1" /> Print Receipt
              </Button>
              <Button loading={updateStatus.isPending} onClick={() => updateStatus.mutate({ id: payModal.id, status: 'paid', paid_amount: payModal.total, payment_method: payMethod })}>
                Confirm Payment
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}

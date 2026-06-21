'use client';

import { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api, getErrorMessage } from '@/lib/api';
import toast from 'react-hot-toast';
import {
  Search, Plus, Minus, Trash2, Receipt, X, CreditCard, Smartphone,
  Banknote, Building2, ShoppingCart, CheckCircle,
} from 'lucide-react';

// ── Types ──────────────────────────────────────────────────────────────────

interface Product {
  id: string;
  name: string;
  sku: string;
  sale_price: number;
  image_url?: string;
}

interface CartItem {
  product_id: string;
  product_name: string;
  product_sku: string;
  qty: number;
  unit_price: number;
  discount_pct: number;
}

interface Session {
  id: string;
  session_number: string;
  cashier_name: string;
  opened_at: string;
  opening_cash: number;
  status: string;
}

const PAYMENT_METHODS = [
  { key: 'cash', label: 'Cash', icon: Banknote, color: 'bg-green-600 hover:bg-green-700' },
  { key: 'card', label: 'Card', icon: CreditCard, color: 'bg-blue-600 hover:bg-blue-700' },
  { key: 'easypaisa', label: 'Easypaisa', icon: Smartphone, color: 'bg-emerald-600 hover:bg-emerald-700' },
  { key: 'jazzcash', label: 'JazzCash', icon: Smartphone, color: 'bg-orange-600 hover:bg-orange-700' },
  { key: 'bank', label: 'Bank', icon: Building2, color: 'bg-indigo-600 hover:bg-indigo-700' },
];

// ── Main Component ─────────────────────────────────────────────────────────

export default function POSPage() {
  const qc = useQueryClient();
  const [search, setSearch] = useState('');
  const [cart, setCart] = useState<CartItem[]>([]);
  const [discountAmount, setDiscountAmount] = useState(0);
  const [paymentMethod, setPaymentMethod] = useState('cash');
  const [paidAmount, setPaidAmount] = useState('');
  const [receipt, setReceipt] = useState<any>(null);
  const [openSessionModal, setOpenSessionModal] = useState(false);
  const [openingCash, setOpeningCash] = useState('');

  // Current session
  const { data: session, refetch: refetchSession } = useQuery<Session | null>({
    queryKey: ['pos-session'],
    queryFn: () => api.get('/pos/sessions/current').then(r => r.data),
  });

  // Products
  const { data: productsData } = useQuery({
    queryKey: ['pos-products', search],
    queryFn: () =>
      api.get(`/inventory/products?limit=200${search ? `&search=${search}` : ''}`).then(r => r.data),
  });

  const products: Product[] = productsData?.items || [];

  // Calculations
  const subtotal = cart.reduce((s, i) => s + i.qty * i.unit_price * (1 - i.discount_pct / 100), 0);
  const total = Math.max(0, subtotal - discountAmount);
  const paid = parseFloat(paidAmount) || 0;
  const change = Math.max(0, paid - total);

  // Cart helpers
  const addToCart = (product: Product) => {
    setCart(prev => {
      const existing = prev.find(i => i.product_id === product.id);
      if (existing) {
        return prev.map(i =>
          i.product_id === product.id ? { ...i, qty: i.qty + 1 } : i
        );
      }
      return [...prev, {
        product_id: product.id,
        product_name: product.name,
        product_sku: product.sku,
        qty: 1,
        unit_price: product.sale_price || 0,
        discount_pct: 0,
      }];
    });
  };

  const updateQty = (product_id: string, delta: number) => {
    setCart(prev =>
      prev
        .map(i => i.product_id === product_id ? { ...i, qty: i.qty + delta } : i)
        .filter(i => i.qty > 0)
    );
  };

  const removeItem = (product_id: string) => {
    setCart(prev => prev.filter(i => i.product_id !== product_id));
  };

  const clearCart = () => {
    setCart([]);
    setDiscountAmount(0);
    setPaidAmount('');
    setPaymentMethod('cash');
  };

  // Open session mutation
  const openSessionMut = useMutation({
    mutationFn: (cash: number) =>
      api.post('/pos/sessions/open', { opening_cash: cash }).then(r => r.data),
    onSuccess: () => {
      toast.success('Session opened!');
      setOpenSessionModal(false);
      setOpeningCash('');
      refetchSession();
    },
    onError: (e: any) => toast.error(getErrorMessage(e)),
  });

  // Create sale mutation
  const saleMut = useMutation({
    mutationFn: (payload: any) => api.post('/pos/sales', payload).then(r => r.data),
    onSuccess: (data) => {
      setReceipt(data);
      clearCart();
      qc.invalidateQueries({ queryKey: ['pos-session'] });
    },
    onError: (e: any) => toast.error(getErrorMessage(e)),
  });

  const completeSale = () => {
    if (!session) {
      toast.error('Open a session first.');
      return;
    }
    if (cart.length === 0) {
      toast.error('Cart is empty.');
      return;
    }
    if (paid < total) {
      toast.error('Paid amount is less than total.');
      return;
    }
    saleMut.mutate({
      session_id: session.id,
      items: cart,
      discount_amount: discountAmount,
      tax_amount: 0,
      paid_amount: paid,
      payment_method: paymentMethod,
    });
  };

  return (
    <div className="flex flex-col h-screen bg-gray-950 text-white overflow-hidden">
      {/* Session Bar */}
      <div className="flex items-center justify-between px-4 py-2 bg-gray-900 border-b border-gray-800 shrink-0">
        <div className="flex items-center gap-3">
          <ShoppingCart size={18} className="text-blue-400" />
          <span className="font-semibold text-blue-400">FlowERP POS</span>
          {session ? (
            <span className="text-xs text-gray-400 bg-gray-800 px-2 py-1 rounded-full">
              Session: {session.session_number} &bull; Cashier: {session.cashier_name || '—'} &bull; Opened: {new Date(session.opened_at).toLocaleTimeString()}
            </span>
          ) : (
            <span className="text-xs text-red-400 bg-red-950 px-2 py-1 rounded-full">No active session</span>
          )}
        </div>
        <div className="flex gap-2">
          {!session && (
            <button
              onClick={() => setOpenSessionModal(true)}
              className="text-xs bg-blue-600 hover:bg-blue-700 px-3 py-1.5 rounded-lg font-medium transition-colors"
            >
              Open Session
            </button>
          )}
          <a href="/pos/sessions" className="text-xs text-gray-400 hover:text-white px-3 py-1.5 rounded-lg border border-gray-700 transition-colors">
            Sessions
          </a>
        </div>
      </div>

      {/* Main area */}
      <div className="flex flex-1 overflow-hidden">
        {/* Left: Products */}
        <div className="flex flex-col flex-1 overflow-hidden border-r border-gray-800">
          {/* Search */}
          <div className="p-3 border-b border-gray-800 shrink-0">
            <div className="relative">
              <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500" />
              <input
                type="text"
                placeholder="Search products..."
                value={search}
                onChange={e => setSearch(e.target.value)}
                className="w-full bg-gray-800 border border-gray-700 rounded-lg pl-9 pr-4 py-2 text-sm text-white placeholder-gray-500 focus:outline-none focus:border-blue-500"
              />
            </div>
          </div>

          {/* Product grid */}
          <div className="flex-1 overflow-y-auto p-3">
            {products.length === 0 ? (
              <div className="text-center text-gray-600 py-16 text-sm">No products found</div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-2">
                {products.map((p) => (
                  <button
                    key={p.id}
                    onClick={() => addToCart(p)}
                    className="bg-gray-800 hover:bg-gray-700 border border-gray-700 hover:border-blue-500 rounded-xl p-3 text-left transition-all group"
                  >
                    <div className="text-xs text-gray-500 mb-1 truncate">{p.sku}</div>
                    <div className="text-sm font-medium text-white line-clamp-2 leading-tight mb-2">{p.name}</div>
                    <div className="text-base font-bold text-blue-400">
                      PKR {(p.sale_price || 0).toLocaleString()}
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Right: Cart */}
        <div className="flex flex-col w-[380px] shrink-0">
          {/* Cart header */}
          <div className="flex items-center justify-between px-4 py-3 border-b border-gray-800 shrink-0">
            <span className="font-semibold text-sm">Cart ({cart.length} items)</span>
            {cart.length > 0 && (
              <button onClick={clearCart} className="text-xs text-red-400 hover:text-red-300">
                Clear
              </button>
            )}
          </div>

          {/* Cart items */}
          <div className="flex-1 overflow-y-auto px-3 py-2 space-y-2">
            {cart.length === 0 ? (
              <div className="text-center text-gray-600 py-12 text-sm">No items in cart</div>
            ) : (
              cart.map(item => (
                <div key={item.product_id} className="bg-gray-800 rounded-lg p-3">
                  <div className="flex justify-between items-start mb-2">
                    <div className="text-sm font-medium text-white flex-1 pr-2 line-clamp-1">{item.product_name}</div>
                    <button onClick={() => removeItem(item.product_id)} className="text-gray-500 hover:text-red-400 shrink-0">
                      <Trash2 size={14} />
                    </button>
                  </div>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-1">
                      <button
                        onClick={() => updateQty(item.product_id, -1)}
                        className="w-6 h-6 bg-gray-700 hover:bg-gray-600 rounded flex items-center justify-center"
                      >
                        <Minus size={12} />
                      </button>
                      <span className="w-8 text-center text-sm">{item.qty}</span>
                      <button
                        onClick={() => updateQty(item.product_id, 1)}
                        className="w-6 h-6 bg-gray-700 hover:bg-gray-600 rounded flex items-center justify-center"
                      >
                        <Plus size={12} />
                      </button>
                    </div>
                    <div className="text-sm text-gray-400">
                      {item.qty} × PKR {item.unit_price.toLocaleString()}
                    </div>
                    <div className="text-sm font-semibold text-white">
                      PKR {(item.qty * item.unit_price * (1 - item.discount_pct / 100)).toLocaleString()}
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>

          {/* Totals & payment */}
          <div className="border-t border-gray-800 p-4 space-y-3 shrink-0">
            <div className="flex justify-between text-sm text-gray-400">
              <span>Subtotal</span>
              <span>PKR {subtotal.toLocaleString()}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-sm text-gray-400">Discount</span>
              <input
                type="number"
                min={0}
                value={discountAmount || ''}
                onChange={e => setDiscountAmount(parseFloat(e.target.value) || 0)}
                placeholder="0"
                className="w-28 bg-gray-800 border border-gray-700 rounded px-2 py-1 text-sm text-right text-white"
              />
            </div>
            <div className="flex justify-between text-base font-bold text-white border-t border-gray-800 pt-2">
              <span>Total</span>
              <span>PKR {total.toLocaleString()}</span>
            </div>

            {/* Payment methods */}
            <div className="grid grid-cols-5 gap-1">
              {PAYMENT_METHODS.map(pm => (
                <button
                  key={pm.key}
                  onClick={() => setPaymentMethod(pm.key)}
                  className={`text-xs py-1.5 rounded-lg font-medium transition-all ${
                    paymentMethod === pm.key
                      ? pm.color + ' text-white ring-2 ring-white/30'
                      : 'bg-gray-800 text-gray-400 hover:bg-gray-700'
                  }`}
                >
                  {pm.label}
                </button>
              ))}
            </div>

            {/* Paid amount & change */}
            <div className="flex gap-2">
              <div className="flex-1">
                <label className="text-xs text-gray-500 mb-1 block">Amount Paid</label>
                <input
                  type="number"
                  min={0}
                  value={paidAmount}
                  onChange={e => setPaidAmount(e.target.value)}
                  placeholder={total.toString()}
                  className="w-full bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-sm text-white"
                />
              </div>
              <div className="flex-1">
                <label className="text-xs text-gray-500 mb-1 block">Change</label>
                <div className="bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-sm text-green-400 font-semibold">
                  PKR {change.toLocaleString()}
                </div>
              </div>
            </div>

            <button
              onClick={completeSale}
              disabled={saleMut.isPending || cart.length === 0 || !session}
              className="w-full bg-blue-600 hover:bg-blue-700 disabled:opacity-40 disabled:cursor-not-allowed text-white font-semibold py-3 rounded-xl transition-colors text-sm flex items-center justify-center gap-2"
            >
              <Receipt size={16} />
              {saleMut.isPending ? 'Processing...' : 'Complete Sale'}
            </button>
          </div>
        </div>
      </div>

      {/* Open Session Modal */}
      {openSessionModal && (
        <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-50">
          <div className="bg-gray-900 border border-gray-700 rounded-2xl p-6 w-80 shadow-2xl">
            <div className="flex justify-between items-center mb-4">
              <h3 className="text-lg font-semibold">Open POS Session</h3>
              <button onClick={() => setOpenSessionModal(false)} className="text-gray-500 hover:text-white">
                <X size={18} />
              </button>
            </div>
            <label className="text-sm text-gray-400 block mb-1">Opening Cash (PKR)</label>
            <input
              type="number"
              min={0}
              value={openingCash}
              onChange={e => setOpeningCash(e.target.value)}
              placeholder="0"
              className="w-full bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-white mb-4"
              autoFocus
            />
            <button
              onClick={() => openSessionMut.mutate(parseFloat(openingCash) || 0)}
              disabled={openSessionMut.isPending}
              className="w-full bg-blue-600 hover:bg-blue-700 disabled:opacity-40 text-white font-semibold py-2.5 rounded-xl transition-colors"
            >
              {openSessionMut.isPending ? 'Opening...' : 'Open Session'}
            </button>
          </div>
        </div>
      )}

      {/* Receipt Modal */}
      {receipt && (
        <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-50">
          <div className="bg-gray-900 border border-gray-700 rounded-2xl p-6 w-96 shadow-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex justify-between items-center mb-4">
              <div className="flex items-center gap-2 text-green-400">
                <CheckCircle size={20} />
                <h3 className="text-lg font-semibold">Sale Complete</h3>
              </div>
              <button onClick={() => setReceipt(null)} className="text-gray-500 hover:text-white">
                <X size={18} />
              </button>
            </div>

            <div className="bg-gray-800 rounded-xl p-4 mb-4">
              <div className="text-center mb-3">
                <div className="text-xl font-bold text-white">{receipt.sale_number}</div>
                <div className="text-xs text-gray-400">{new Date(receipt.created_at).toLocaleString()}</div>
              </div>
              <div className="space-y-1 mb-3 border-t border-gray-700 pt-3">
                {receipt.items?.map((item: any, idx: number) => (
                  <div key={idx} className="flex justify-between text-sm">
                    <span className="text-gray-300">{item.product_name} × {item.qty}</span>
                    <span className="text-white">PKR {item.line_total.toLocaleString()}</span>
                  </div>
                ))}
              </div>
              <div className="border-t border-gray-700 pt-3 space-y-1">
                <div className="flex justify-between text-sm text-gray-400">
                  <span>Subtotal</span>
                  <span>PKR {receipt.subtotal?.toLocaleString()}</span>
                </div>
                {receipt.discount_amount > 0 && (
                  <div className="flex justify-between text-sm text-gray-400">
                    <span>Discount</span>
                    <span>- PKR {receipt.discount_amount?.toLocaleString()}</span>
                  </div>
                )}
                <div className="flex justify-between text-base font-bold text-white">
                  <span>Total</span>
                  <span>PKR {receipt.total?.toLocaleString()}</span>
                </div>
                <div className="flex justify-between text-sm text-gray-400">
                  <span>Paid ({receipt.payment_method})</span>
                  <span>PKR {receipt.paid_amount?.toLocaleString()}</span>
                </div>
                {receipt.change_amount > 0 && (
                  <div className="flex justify-between text-sm font-semibold text-green-400">
                    <span>Change</span>
                    <span>PKR {receipt.change_amount?.toLocaleString()}</span>
                  </div>
                )}
              </div>
            </div>

            <button
              onClick={() => setReceipt(null)}
              className="w-full bg-blue-600 hover:bg-blue-700 text-white font-semibold py-2.5 rounded-xl transition-colors"
            >
              New Sale
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

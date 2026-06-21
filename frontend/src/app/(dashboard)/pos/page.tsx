'use client';

import { useState, useEffect, useRef } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api, getErrorMessage } from '@/lib/api';
import { useAuthStore } from '@/store/auth.store';
import toast from 'react-hot-toast';
import {
  Search, Plus, Minus, Trash2, X, ShoppingCart, ChevronDown,
  Banknote, CreditCard, Smartphone, Building2, Receipt,
  CheckCircle, Clock, Tag, Pause, Table2, Settings,
  PauseCircle, RotateCcw,
} from 'lucide-react';

// ── Types ─────────────────────────────────────────────────────────────────────

interface Product {
  id: string;
  name: string;
  sku: string;
  sale_price: number;
  category?: string;
  stock_quantity?: number;
}

interface Category {
  id: string;
  name: string;
  icon?: string;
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

interface Customer {
  id: string;
  name: string;
  phone: string;
  tier: string;
  points_balance: number;
  total_spent: number;
}

interface Discount {
  id: string;
  name: string;
  type: 'percentage' | 'fixed';
  value: number;
  min_order_amount?: number;
}

interface TableItem {
  id: string;
  table_number: string;
  capacity: number;
  status: 'available' | 'occupied' | 'reserved' | 'cleaning';
  current_sale_total?: number;
}

interface Hold {
  id: string;
  customer_name?: string;
  total: number;
  created_at: string;
  items: CartItem[];
  notes?: string;
}

interface SplitPayment {
  method: string;
  amount: string;
}

const PAYMENT_METHODS = [
  { key: 'cash', label: 'Cash', emoji: '💵' },
  { key: 'card', label: 'Card', emoji: '💳' },
  { key: 'easypaisa', label: 'Easypaisa', emoji: '📱' },
  { key: 'jazzcash', label: 'JazzCash', emoji: '📱' },
  { key: 'bank', label: 'Bank', emoji: '🏦' },
];

const TIER_COLORS: Record<string, string> = {
  standard: 'bg-gray-600 text-gray-100',
  silver: 'bg-slate-500 text-slate-100',
  gold: 'bg-yellow-600 text-yellow-100',
  platinum: 'bg-purple-600 text-purple-100',
};

const TABLE_COLORS: Record<string, string> = {
  available: 'bg-green-600/20 border-green-500 text-green-400',
  occupied: 'bg-red-600/20 border-red-500 text-red-400',
  reserved: 'bg-orange-600/20 border-orange-500 text-orange-400',
  cleaning: 'bg-gray-700/20 border-gray-500 text-gray-400',
};

// ── Main Component ─────────────────────────────────────────────────────────────

export default function POSPage() {
  const qc = useQueryClient();
  const user = useAuthStore(s => s.user);
  const isRestaurant = ['restaurant', 'pos'].includes(user?.industry || '');

  // UI state
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [customerSearch, setCustomerSearch] = useState('');
  const [customerDropdown, setCustomerDropdown] = useState<Customer[]>([]);
  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(null);
  const [selectedTable, setSelectedTable] = useState<TableItem | null>(null);
  const [discountAmount, setDiscountAmount] = useState(0);
  const [selectedDiscount, setSelectedDiscount] = useState<Discount | null>(null);
  const [loyaltyRedeem, setLoyaltyRedeem] = useState(0);
  const [paymentMethod, setPaymentMethod] = useState('cash');
  const [splitMode, setSplitMode] = useState(false);
  const [splitPayments, setSplitPayments] = useState<SplitPayment[]>([{ method: 'cash', amount: '' }]);
  const [cashPaid, setCashPaid] = useState('');
  const [receipt, setReceipt] = useState<any>(null);
  const [openSessionModal, setOpenSessionModal] = useState(false);
  const [openingCash, setOpeningCash] = useState('');
  const [showHoldsDrawer, setShowHoldsDrawer] = useState(false);
  const [showTablesModal, setShowTablesModal] = useState(false);
  const [currentTime, setCurrentTime] = useState(new Date());
  const [sessionDuration, setSessionDuration] = useState('');
  const [addCategoryModal, setAddCategoryModal] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState('');
  const [showDiscountDropdown, setShowDiscountDropdown] = useState(false);
  const [showTableDropdown, setShowTableDropdown] = useState(false);
  const customerSearchRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Clock
  useEffect(() => {
    const t = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => clearInterval(t);
  }, []);

  // Session duration
  const { data: session, refetch: refetchSession } = useQuery<Session | null>({
    queryKey: ['pos-session-current'],
    queryFn: () => api.get('/pos/sessions/current').then(r => r.data).catch(() => null),
  });

  useEffect(() => {
    if (!session?.opened_at) return;
    const update = () => {
      const diff = Math.floor((Date.now() - new Date(session.opened_at).getTime()) / 1000);
      const h = Math.floor(diff / 3600);
      const m = Math.floor((diff % 3600) / 60);
      setSessionDuration(`${h}h ${m}m`);
    };
    update();
    const t = setInterval(update, 60000);
    return () => clearInterval(t);
  }, [session]);

  // Queries
  const { data: productsData } = useQuery({
    queryKey: ['pos-products', search],
    queryFn: () => api.get(`/inventory/products?limit=200${search ? `&search=${search}` : ''}`).then(r => r.data),
  });

  const { data: categories = [] } = useQuery<Category[]>({
    queryKey: ['pos-categories'],
    queryFn: () => api.get('/pos/categories').then(r => r.data),
  });

  const { data: discounts = [] } = useQuery<Discount[]>({
    queryKey: ['pos-discounts'],
    queryFn: () => api.get('/pos/discounts').then(r => r.data),
  });

  const { data: tables = [] } = useQuery<TableItem[]>({
    queryKey: ['pos-tables'],
    queryFn: () => api.get('/pos/tables').then(r => r.data),
  });

  const { data: holds = [], refetch: refetchHolds } = useQuery<Hold[]>({
    queryKey: ['pos-holds'],
    queryFn: () => api.get('/pos/holds').then(r => r.data),
  });

  const products: Product[] = productsData?.items || productsData || [];
  const filteredProducts = products.filter(p => {
    if (selectedCategory && p.category !== selectedCategory) return false;
    return true;
  });

  // Calculations
  const subtotal = cart.reduce((s, i) => s + i.qty * i.unit_price * (1 - i.discount_pct / 100), 0);
  const totalDiscount = discountAmount + (selectedDiscount
    ? selectedDiscount.type === 'percentage'
      ? subtotal * selectedDiscount.value / 100
      : selectedDiscount.value
    : 0);
  const loyaltyValue = loyaltyRedeem;
  const grandTotal = Math.max(0, subtotal - totalDiscount - loyaltyValue);
  const cashPaidNum = parseFloat(cashPaid) || 0;
  const change = paymentMethod === 'cash' ? Math.max(0, cashPaidNum - grandTotal) : 0;

  // Cart helpers
  const addToCart = (product: Product) => {
    setCart(prev => {
      const existing = prev.find(i => i.product_id === product.id);
      if (existing) return prev.map(i => i.product_id === product.id ? { ...i, qty: i.qty + 1 } : i);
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
    setCart(prev => prev.map(i => i.product_id === product_id ? { ...i, qty: i.qty + delta } : i).filter(i => i.qty > 0));
  };

  const removeItem = (product_id: string) => setCart(prev => prev.filter(i => i.product_id !== product_id));

  const clearCart = () => {
    setCart([]);
    setDiscountAmount(0);
    setSelectedDiscount(null);
    setLoyaltyRedeem(0);
    setCashPaid('');
    setPaymentMethod('cash');
    setSplitMode(false);
    setSplitPayments([{ method: 'cash', amount: '' }]);
    setSelectedCustomer(null);
    setCustomerSearch('');
    setSelectedTable(null);
  };

  // Customer search
  const handleCustomerSearch = (val: string) => {
    setCustomerSearch(val);
    if (customerSearchRef.current) clearTimeout(customerSearchRef.current);
    if (val.length < 2) { setCustomerDropdown([]); return; }
    customerSearchRef.current = setTimeout(() => {
      api.get(`/pos/customers?search=${val}`).then(r => setCustomerDropdown(r.data?.items || r.data || []));
    }, 300);
  };

  // Mutations
  const openSessionMut = useMutation({
    mutationFn: (cash: number) => api.post('/pos/sessions/open', { opening_cash: cash }).then(r => r.data),
    onSuccess: () => { toast.success('Session opened!'); setOpenSessionModal(false); setOpeningCash(''); refetchSession(); },
    onError: (e: any) => toast.error(getErrorMessage(e)),
  });

  const saleMut = useMutation({
    mutationFn: (payload: any) => api.post('/pos/sales', payload).then(r => r.data),
    onSuccess: (data) => {
      setReceipt(data);
      clearCart();
      qc.invalidateQueries({ queryKey: ['pos-session-current'] });
      qc.invalidateQueries({ queryKey: ['pos-holds'] });
    },
    onError: (e: any) => toast.error(getErrorMessage(e)),
  });

  const holdMut = useMutation({
    mutationFn: (payload: any) => api.post('/pos/holds', payload).then(r => r.data),
    onSuccess: () => { toast.success('Sale held!'); clearCart(); refetchHolds(); setShowHoldsDrawer(true); },
    onError: (e: any) => toast.error(getErrorMessage(e)),
  });

  const deleteHoldMut = useMutation({
    mutationFn: (id: string) => api.delete(`/pos/holds/${id}`).then(r => r.data),
    onSuccess: () => { toast.success('Hold deleted'); refetchHolds(); },
    onError: (e: any) => toast.error(getErrorMessage(e)),
  });

  const addCategoryMut = useMutation({
    mutationFn: (name: string) => api.post('/pos/categories', { name }).then(r => r.data),
    onSuccess: () => { toast.success('Category added'); qc.invalidateQueries({ queryKey: ['pos-categories'] }); setAddCategoryModal(false); setNewCategoryName(''); },
    onError: (e: any) => toast.error(getErrorMessage(e)),
  });

  const completeSale = () => {
    if (!session) { toast.error('Open a session first.'); return; }
    if (cart.length === 0) { toast.error('Cart is empty.'); return; }
    if (!splitMode && paymentMethod === 'cash' && cashPaidNum < grandTotal) {
      toast.error('Paid amount less than total.'); return;
    }
    saleMut.mutate({
      session_id: session.id,
      customer_id: selectedCustomer?.id,
      table_id: selectedTable?.id,
      items: cart,
      discount_amount: totalDiscount,
      loyalty_redeemed: loyaltyValue,
      tax_amount: 0,
      paid_amount: splitMode ? splitPayments.reduce((s, p) => s + (parseFloat(p.amount) || 0), 0) : cashPaidNum || grandTotal,
      payment_method: splitMode ? 'split' : paymentMethod,
      split_payments: splitMode ? splitPayments : undefined,
    });
  };

  const holdSale = () => {
    if (cart.length === 0) { toast.error('Cart is empty.'); return; }
    holdMut.mutate({
      customer_id: selectedCustomer?.id,
      customer_name: selectedCustomer?.name || 'Walk-in',
      items: cart,
      total: grandTotal,
    });
  };

  const resumeHold = (hold: Hold) => {
    setCart(hold.items);
    setShowHoldsDrawer(false);
  };

  return (
    <div className="flex flex-col h-screen bg-gray-950 text-white overflow-hidden">
      {/* Top Bar */}
      <div className="flex items-center justify-between px-4 py-2 bg-gray-900 border-b border-white/10 shrink-0 z-10">
        <div className="flex items-center gap-3">
          <ShoppingCart size={18} className="text-violet-400" />
          <span className="font-bold text-violet-400 text-sm">FlowERP POS</span>
          {session ? (
            <span className="text-xs text-gray-400 bg-gray-800 px-2 py-1 rounded-full">
              Session #{session.session_number} &bull; Cashier: {session.cashier_name || '—'} &bull; {sessionDuration}
            </span>
          ) : (
            <span className="text-xs bg-orange-950 text-orange-400 border border-orange-800/50 px-3 py-1 rounded-full font-medium">
              No open session
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
          <span className="text-sm font-mono text-gray-300 bg-gray-800 px-3 py-1 rounded-lg">
            <Clock size={12} className="inline mr-1.5 text-gray-500" />
            {currentTime.toLocaleTimeString()}
          </span>

          {!session && (
            <button
              onClick={() => setOpenSessionModal(true)}
              className="text-xs bg-violet-600 hover:bg-violet-700 px-3 py-1.5 rounded-lg font-medium transition-colors"
            >
              Open Session
            </button>
          )}

          <button
            onClick={() => { setShowHoldsDrawer(true); refetchHolds(); }}
            className="relative text-xs bg-gray-800 hover:bg-gray-700 px-3 py-1.5 rounded-lg border border-white/10 transition-colors flex items-center gap-1.5"
          >
            <PauseCircle size={14} className="text-yellow-400" />
            Holds
            {holds.length > 0 && (
              <span className="absolute -top-1.5 -right-1.5 bg-yellow-500 text-yellow-950 text-[10px] font-bold w-4 h-4 rounded-full flex items-center justify-center">
                {holds.length}
              </span>
            )}
          </button>

          {isRestaurant && (
            <button
              onClick={() => setShowTablesModal(true)}
              className="text-xs bg-gray-800 hover:bg-gray-700 px-3 py-1.5 rounded-lg border border-white/10 transition-colors flex items-center gap-1.5"
            >
              <Table2 size={14} className="text-blue-400" />
              Tables
            </button>
          )}

          <a href="/pos/sessions" className="text-gray-400 hover:text-white p-1.5 rounded-lg border border-white/10 transition-colors">
            <Settings size={14} />
          </a>
        </div>
      </div>

      {/* Main 3-column layout */}
      <div className="flex flex-1 overflow-hidden">
        {/* Category Sidebar */}
        <div className="w-48 bg-gray-900 border-r border-white/10 flex flex-col shrink-0">
          <div className="flex-1 overflow-y-auto p-2 space-y-1">
            <button
              onClick={() => setSelectedCategory(null)}
              className={`w-full text-left px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                !selectedCategory ? 'bg-violet-600 text-white' : 'text-gray-300 hover:bg-gray-800'
              }`}
            >
              All Products
            </button>
            {categories.map(cat => (
              <button
                key={cat.id}
                onClick={() => setSelectedCategory(cat.name)}
                className={`w-full text-left px-3 py-2 rounded-lg text-sm transition-colors flex items-center gap-2 ${
                  selectedCategory === cat.name ? 'bg-violet-600 text-white' : 'text-gray-300 hover:bg-gray-800'
                }`}
              >
                {cat.icon && <span>{cat.icon}</span>}
                <span className="truncate">{cat.name}</span>
              </button>
            ))}
          </div>
          <div className="p-2 border-t border-white/10">
            <button
              onClick={() => setAddCategoryModal(true)}
              className="w-full text-xs text-gray-500 hover:text-gray-300 py-2 rounded-lg hover:bg-gray-800 transition-colors flex items-center justify-center gap-1"
            >
              <Plus size={12} /> Add Category
            </button>
          </div>
        </div>

        {/* Product Grid */}
        <div className="flex-1 flex flex-col overflow-hidden">
          <div className="p-3 border-b border-white/10 shrink-0">
            <div className="relative">
              <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500" />
              <input
                type="text"
                placeholder="Search products..."
                value={search}
                onChange={e => setSearch(e.target.value)}
                className="w-full bg-gray-900/50 border border-white/10 rounded-lg pl-9 pr-4 py-2 text-sm text-white placeholder-gray-500 focus:outline-none focus:border-violet-500"
              />
            </div>
          </div>
          <div className="flex-1 overflow-y-auto p-3">
            {filteredProducts.length === 0 ? (
              <div className="text-center text-gray-600 py-20 text-sm">No products found</div>
            ) : (
              <div className="grid grid-cols-3 xl:grid-cols-4 gap-2">
                {filteredProducts.map(p => (
                  <button
                    key={p.id}
                    onClick={() => addToCart(p)}
                    className="bg-gray-800 hover:border-violet-500 border border-white/10 rounded-xl p-3 text-left transition-all hover:bg-gray-750 group"
                  >
                    <div className="font-semibold text-sm text-white line-clamp-2 leading-tight mb-1">{p.name}</div>
                    <div className="text-xs text-gray-500 mb-2 truncate">{p.sku}</div>
                    <div className="text-violet-400 font-bold text-sm">PKR {(p.sale_price || 0).toLocaleString()}</div>
                    <div className={`mt-1 text-xs font-medium ${(p.stock_quantity ?? 1) > 0 ? 'text-green-400' : 'text-red-400'}`}>
                      {(p.stock_quantity ?? 1) > 0 ? `In Stock: ${p.stock_quantity ?? '✓'}` : 'Out of Stock'}
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Cart Panel */}
        <div className="w-80 bg-gray-900 border-l border-white/10 flex flex-col shrink-0">
          {/* Customer search */}
          <div className="p-3 border-b border-white/10 space-y-2 shrink-0">
            <div className="relative">
              <input
                type="text"
                placeholder="Search customer (name/phone)..."
                value={customerSearch}
                onChange={e => handleCustomerSearch(e.target.value)}
                className="w-full bg-gray-800 border border-white/10 rounded-lg px-3 py-2 text-xs text-white placeholder-gray-500 focus:outline-none focus:border-violet-500"
              />
              {customerDropdown.length > 0 && (
                <div className="absolute top-full left-0 right-0 bg-gray-800 border border-white/10 rounded-lg mt-1 z-20 max-h-40 overflow-y-auto">
                  {customerDropdown.map(c => (
                    <button
                      key={c.id}
                      onClick={() => { setSelectedCustomer(c); setCustomerSearch(c.name); setCustomerDropdown([]); }}
                      className="w-full text-left px-3 py-2 hover:bg-gray-700 text-xs text-white border-b border-white/5 last:border-0"
                    >
                      <div className="font-medium">{c.name}</div>
                      <div className="text-gray-400">{c.phone}</div>
                    </button>
                  ))}
                </div>
              )}
            </div>
            {selectedCustomer && (
              <div className="flex items-center justify-between bg-gray-800 rounded-lg px-3 py-2">
                <div>
                  <div className="text-xs font-medium text-white">{selectedCustomer.name}</div>
                  <div className="text-xs text-gray-400">🏆 {selectedCustomer.points_balance} pts</div>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className={`text-xs px-2 py-0.5 rounded-full font-medium capitalize ${TIER_COLORS[selectedCustomer.tier] || TIER_COLORS.standard}`}>
                    {selectedCustomer.tier}
                  </span>
                  <button onClick={() => { setSelectedCustomer(null); setCustomerSearch(''); }} className="text-gray-500 hover:text-white">
                    <X size={12} />
                  </button>
                </div>
              </div>
            )}
            {/* Table selector — restaurant/cafe only */}
            {isRestaurant && <div className="relative">
              <button
                onClick={() => setShowTableDropdown(!showTableDropdown)}
                className="w-full text-left bg-gray-800 border border-white/10 rounded-lg px-3 py-2 text-xs text-white flex items-center justify-between"
              >
                <span>{selectedTable ? `Table ${selectedTable.table_number}` : 'No Table'}</span>
                <ChevronDown size={12} className="text-gray-500" />
              </button>
              {showTableDropdown && (
                <div className="absolute top-full left-0 right-0 bg-gray-800 border border-white/10 rounded-lg mt-1 z-20 max-h-40 overflow-y-auto">
                  <button
                    onClick={() => { setSelectedTable(null); setShowTableDropdown(false); }}
                    className="w-full text-left px-3 py-2 hover:bg-gray-700 text-xs text-gray-300 border-b border-white/5"
                  >
                    No Table
                  </button>
                  {tables.filter(t => t.status === 'available').map(t => (
                    <button
                      key={t.id}
                      onClick={() => { setSelectedTable(t); setShowTableDropdown(false); }}
                      className="w-full text-left px-3 py-2 hover:bg-gray-700 text-xs text-white border-b border-white/5 last:border-0"
                    >
                      Table {t.table_number} (cap: {t.capacity})
                    </button>
                  ))}
                </div>
              )}
            </div>}
          </div>

          {/* Cart items */}
          <div className="flex-1 overflow-y-auto px-3 py-2 space-y-2">
            {cart.length === 0 ? (
              <div className="text-center text-gray-600 py-16">
                <ShoppingCart size={32} className="mx-auto mb-2 opacity-30" />
                <p className="text-sm">Cart is empty</p>
              </div>
            ) : (
              cart.map(item => (
                <div key={item.product_id} className="bg-gray-800 rounded-lg p-3">
                  <div className="flex justify-between items-start mb-2">
                    <div className="text-xs font-medium text-white flex-1 pr-2 line-clamp-2">{item.product_name}</div>
                    <button onClick={() => removeItem(item.product_id)} className="text-gray-500 hover:text-red-400 shrink-0">
                      <X size={12} />
                    </button>
                  </div>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-1">
                      <button onClick={() => updateQty(item.product_id, -1)} className="w-5 h-5 bg-gray-700 hover:bg-gray-600 rounded flex items-center justify-center">
                        <Minus size={10} />
                      </button>
                      <span className="w-6 text-center text-xs font-bold">{item.qty}</span>
                      <button onClick={() => updateQty(item.product_id, 1)} className="w-5 h-5 bg-gray-700 hover:bg-gray-600 rounded flex items-center justify-center">
                        <Plus size={10} />
                      </button>
                    </div>
                    <div className="text-xs text-gray-400">{item.qty} × {item.unit_price.toLocaleString()}</div>
                    <div className="text-xs font-bold text-white">PKR {(item.qty * item.unit_price).toLocaleString()}</div>
                  </div>
                </div>
              ))
            )}
          </div>

          {/* Discount + Loyalty + Totals + Payment */}
          <div className="border-t border-white/10 p-3 space-y-2 shrink-0">
            {/* Discount */}
            <div className="relative">
              <button
                onClick={() => setShowDiscountDropdown(!showDiscountDropdown)}
                className="w-full text-left bg-gray-800 border border-white/10 rounded-lg px-3 py-1.5 text-xs text-gray-300 flex items-center justify-between"
              >
                <span className="flex items-center gap-1.5"><Tag size={11} /> {selectedDiscount ? selectedDiscount.name : 'Apply Discount'}</span>
                <ChevronDown size={11} />
              </button>
              {showDiscountDropdown && (
                <div className="absolute bottom-full left-0 right-0 bg-gray-800 border border-white/10 rounded-lg mb-1 z-20 max-h-40 overflow-y-auto">
                  <button onClick={() => { setSelectedDiscount(null); setShowDiscountDropdown(false); }} className="w-full text-left px-3 py-2 hover:bg-gray-700 text-xs text-gray-400 border-b border-white/5">No Discount</button>
                  {discounts.map(d => (
                    <button key={d.id} onClick={() => { setSelectedDiscount(d); setShowDiscountDropdown(false); }} className="w-full text-left px-3 py-2 hover:bg-gray-700 text-xs text-white border-b border-white/5 last:border-0">
                      {d.name} — {d.type === 'percentage' ? `${d.value}%` : `PKR ${d.value}`}
                    </button>
                  ))}
                </div>
              )}
            </div>
            {selectedDiscount && (
              <div className="text-xs text-green-400 bg-green-950/30 rounded px-2 py-1">
                {selectedDiscount.name} → -PKR {
                  selectedDiscount.type === 'percentage'
                    ? (subtotal * selectedDiscount.value / 100).toFixed(0)
                    : selectedDiscount.value
                }
              </div>
            )}
            <div className="flex items-center gap-2">
              <span className="text-xs text-gray-500">Manual Disc:</span>
              <input type="number" min={0} value={discountAmount || ''} onChange={e => setDiscountAmount(parseFloat(e.target.value) || 0)} placeholder="0" className="flex-1 bg-gray-800 border border-white/10 rounded px-2 py-1 text-xs text-white" />
            </div>

            {/* Loyalty */}
            {selectedCustomer && (
              <div className="bg-yellow-950/30 border border-yellow-800/30 rounded-lg px-3 py-2 space-y-1">
                <div className="text-xs text-yellow-400 font-medium">Redeem Points (1pt = PKR 1)</div>
                <div className="flex items-center gap-2">
                  <input
                    type="number" min={0} max={Math.min(selectedCustomer.points_balance, grandTotal)}
                    value={loyaltyRedeem || ''}
                    onChange={e => setLoyaltyRedeem(Math.min(parseFloat(e.target.value) || 0, selectedCustomer.points_balance))}
                    placeholder="0"
                    className="flex-1 bg-gray-800 border border-white/10 rounded px-2 py-1 text-xs text-white"
                  />
                  <span className="text-xs text-yellow-300">= PKR {loyaltyRedeem}</span>
                </div>
              </div>
            )}

            {/* Totals */}
            <div className="space-y-1 py-1">
              <div className="flex justify-between text-xs text-gray-400">
                <span>Subtotal</span><span>PKR {subtotal.toLocaleString()}</span>
              </div>
              {totalDiscount > 0 && (
                <div className="flex justify-between text-xs text-green-400">
                  <span>Discount</span><span>-PKR {totalDiscount.toLocaleString()}</span>
                </div>
              )}
              <div className="flex justify-between text-xs text-gray-400">
                <span>Tax (0%)</span><span>PKR 0</span>
              </div>
              {loyaltyRedeem > 0 && (
                <div className="flex justify-between text-xs text-yellow-400">
                  <span>Loyalty</span><span>-PKR {loyaltyRedeem}</span>
                </div>
              )}
              <div className="flex justify-between text-base font-bold text-violet-400 pt-1 border-t border-white/10">
                <span>Grand Total</span><span>PKR {grandTotal.toLocaleString()}</span>
              </div>
            </div>

            {/* Payment methods */}
            <div className="grid grid-cols-5 gap-1">
              {PAYMENT_METHODS.map(pm => (
                <button
                  key={pm.key}
                  onClick={() => { setPaymentMethod(pm.key); setSplitMode(false); }}
                  className={`text-xs py-1.5 rounded-lg font-medium transition-all flex flex-col items-center gap-0.5 ${
                    paymentMethod === pm.key && !splitMode
                      ? 'bg-violet-600 text-white'
                      : 'bg-gray-800 text-gray-400 hover:bg-gray-700'
                  }`}
                >
                  <span>{pm.emoji}</span>
                  <span className="text-[9px]">{pm.label}</span>
                </button>
              ))}
            </div>

            {/* Split toggle */}
            <button
              onClick={() => { setSplitMode(!splitMode); if (!splitMode) setPaymentMethod(''); }}
              className={`w-full text-xs py-1.5 rounded-lg border transition-colors ${splitMode ? 'border-violet-500 text-violet-400 bg-violet-950/30' : 'border-white/10 text-gray-500 hover:text-gray-300'}`}
            >
              {splitMode ? '✓ Split Payment' : 'Split Payment'}
            </button>

            {splitMode && (
              <div className="space-y-1.5">
                {splitPayments.map((sp, idx) => (
                  <div key={idx} className="flex gap-1.5">
                    <select
                      value={sp.method}
                      onChange={e => setSplitPayments(prev => prev.map((p, i) => i === idx ? { ...p, method: e.target.value } : p))}
                      className="flex-1 bg-gray-800 border border-white/10 rounded px-2 py-1 text-xs text-white"
                    >
                      {PAYMENT_METHODS.map(pm => <option key={pm.key} value={pm.key}>{pm.label}</option>)}
                    </select>
                    <input
                      type="number"
                      placeholder="Amount"
                      value={sp.amount}
                      onChange={e => setSplitPayments(prev => prev.map((p, i) => i === idx ? { ...p, amount: e.target.value } : p))}
                      className="w-24 bg-gray-800 border border-white/10 rounded px-2 py-1 text-xs text-white"
                    />
                    {idx > 0 && (
                      <button onClick={() => setSplitPayments(prev => prev.filter((_, i) => i !== idx))} className="text-red-400 hover:text-red-300">
                        <X size={12} />
                      </button>
                    )}
                  </div>
                ))}
                <button onClick={() => setSplitPayments(prev => [...prev, { method: 'cash', amount: '' }])} className="text-xs text-violet-400 hover:text-violet-300 flex items-center gap-1">
                  <Plus size={11} /> Add Payment
                </button>
              </div>
            )}

            {/* Cash input */}
            {!splitMode && paymentMethod === 'cash' && (
              <div className="flex gap-2">
                <div className="flex-1">
                  <label className="text-[10px] text-gray-500 mb-1 block">Cash Received</label>
                  <input type="number" min={0} value={cashPaid} onChange={e => setCashPaid(e.target.value)} placeholder={grandTotal.toString()} className="w-full bg-gray-800 border border-white/10 rounded-lg px-2 py-1.5 text-xs text-white" />
                </div>
                <div className="flex-1">
                  <label className="text-[10px] text-gray-500 mb-1 block">Change</label>
                  <div className="bg-gray-800 border border-white/10 rounded-lg px-2 py-1.5 text-xs text-green-400 font-bold">PKR {change.toLocaleString()}</div>
                </div>
              </div>
            )}

            {/* Action buttons */}
            <div className="flex gap-2">
              <button
                onClick={holdSale}
                disabled={holdMut.isPending || cart.length === 0}
                className="flex-1 bg-gray-800 hover:bg-gray-700 disabled:opacity-40 border border-white/10 text-gray-300 text-xs font-medium py-2.5 rounded-xl transition-colors flex items-center justify-center gap-1"
              >
                <Pause size={13} /> Hold
              </button>
              <button
                onClick={completeSale}
                disabled={saleMut.isPending || cart.length === 0 || !session}
                className="flex-[2] bg-violet-600 hover:bg-violet-700 disabled:opacity-40 disabled:cursor-not-allowed text-white text-xs font-bold py-2.5 rounded-xl transition-colors flex items-center justify-center gap-1.5"
              >
                <Receipt size={13} /> {saleMut.isPending ? 'Processing...' : 'Complete Sale'}
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* ── Open Session Modal ─────────────────────────────────────────────────── */}
      {openSessionModal && (
        <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-50">
          <div className="bg-gray-900 border border-white/10 rounded-2xl p-6 w-80 shadow-2xl">
            <div className="flex justify-between items-center mb-4">
              <h3 className="text-base font-semibold">Open POS Session</h3>
              <button onClick={() => setOpenSessionModal(false)} className="text-gray-500 hover:text-white"><X size={16} /></button>
            </div>
            <label className="text-xs text-gray-400 block mb-1">Opening Cash (PKR)</label>
            <input type="number" min={0} value={openingCash} onChange={e => setOpeningCash(e.target.value)} placeholder="0" className="w-full bg-gray-800 border border-white/10 rounded-lg px-3 py-2 text-white text-sm mb-4" autoFocus />
            <button
              onClick={() => openSessionMut.mutate(parseFloat(openingCash) || 0)}
              disabled={openSessionMut.isPending}
              className="w-full bg-violet-600 hover:bg-violet-700 disabled:opacity-40 text-white font-semibold py-2.5 rounded-xl transition-colors text-sm"
            >
              {openSessionMut.isPending ? 'Opening...' : 'Open Session'}
            </button>
          </div>
        </div>
      )}

      {/* ── Add Category Modal ─────────────────────────────────────────────────── */}
      {addCategoryModal && (
        <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-50">
          <div className="bg-gray-900 border border-white/10 rounded-2xl p-6 w-72 shadow-2xl">
            <div className="flex justify-between items-center mb-4">
              <h3 className="text-base font-semibold">Add Category</h3>
              <button onClick={() => setAddCategoryModal(false)} className="text-gray-500 hover:text-white"><X size={16} /></button>
            </div>
            <input type="text" value={newCategoryName} onChange={e => setNewCategoryName(e.target.value)} placeholder="Category name" className="w-full bg-gray-800 border border-white/10 rounded-lg px-3 py-2 text-white text-sm mb-4" autoFocus />
            <button
              onClick={() => addCategoryMut.mutate(newCategoryName)}
              disabled={!newCategoryName.trim() || addCategoryMut.isPending}
              className="w-full bg-violet-600 hover:bg-violet-700 disabled:opacity-40 text-white font-semibold py-2.5 rounded-xl transition-colors text-sm"
            >
              {addCategoryMut.isPending ? 'Adding...' : 'Add Category'}
            </button>
          </div>
        </div>
      )}

      {/* ── Holds Drawer ───────────────────────────────────────────────────────── */}
      {showHoldsDrawer && (
        <div className="fixed inset-0 z-50 flex">
          <div className="flex-1 bg-black/50" onClick={() => setShowHoldsDrawer(false)} />
          <div className="w-80 bg-gray-900 border-l border-white/10 flex flex-col">
            <div className="flex items-center justify-between px-4 py-3 border-b border-white/10">
              <h3 className="font-semibold text-sm">Held Sales ({holds.length})</h3>
              <button onClick={() => setShowHoldsDrawer(false)} className="text-gray-500 hover:text-white"><X size={16} /></button>
            </div>
            <div className="flex-1 overflow-y-auto p-3 space-y-2">
              {holds.length === 0 ? (
                <div className="text-center text-gray-600 py-12 text-sm">No held sales</div>
              ) : holds.map(hold => (
                <div key={hold.id} className="bg-gray-800 rounded-xl p-3">
                  <div className="flex justify-between items-start mb-2">
                    <div>
                      <div className="text-sm font-medium text-white">{hold.customer_name || 'Walk-in'}</div>
                      <div className="text-xs text-gray-400">{new Date(hold.created_at).toLocaleTimeString()} &bull; PKR {hold.total.toLocaleString()}</div>
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <button
                      onClick={() => resumeHold(hold)}
                      className="flex-1 text-xs bg-violet-600 hover:bg-violet-700 text-white py-1.5 rounded-lg flex items-center justify-center gap-1 transition-colors"
                    >
                      <RotateCcw size={11} /> Resume
                    </button>
                    <button
                      onClick={() => deleteHoldMut.mutate(hold.id)}
                      className="text-xs bg-red-950/50 hover:bg-red-900/50 text-red-400 px-3 py-1.5 rounded-lg border border-red-800/30 transition-colors"
                    >
                      <Trash2 size={11} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ── Tables Modal ───────────────────────────────────────────────────────── */}
      {showTablesModal && (
        <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-50">
          <div className="bg-gray-900 border border-white/10 rounded-2xl p-6 w-[480px] shadow-2xl">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-semibold">Tables</h3>
              <button onClick={() => setShowTablesModal(false)} className="text-gray-500 hover:text-white"><X size={16} /></button>
            </div>
            <div className="flex gap-3 mb-4 text-xs">
              {[['available', 'green'], ['occupied', 'red'], ['reserved', 'orange'], ['cleaning', 'gray']].map(([s, c]) => (
                <span key={s} className="flex items-center gap-1 capitalize text-gray-400">
                  <span className={`w-2.5 h-2.5 rounded-full bg-${c}-500`} /> {s}
                </span>
              ))}
            </div>
            <div className="grid grid-cols-4 gap-2">
              {tables.map(t => (
                <button
                  key={t.id}
                  onClick={() => {
                    if (t.status === 'available') { setSelectedTable(t); setShowTablesModal(false); toast.success(`Table ${t.table_number} selected`); }
                    else toast(`Table ${t.table_number} is ${t.status}`, { icon: 'ℹ️' });
                  }}
                  className={`border rounded-xl p-3 text-center transition-all ${TABLE_COLORS[t.status] || 'border-white/10 text-gray-400'}`}
                >
                  <div className="font-bold text-sm">T{t.table_number}</div>
                  <div className="text-[10px] mt-0.5 capitalize">{t.status}</div>
                  {t.current_sale_total ? <div className="text-[10px] mt-0.5">PKR {t.current_sale_total}</div> : <div className="text-[10px] mt-0.5">Cap: {t.capacity}</div>}
                </button>
              ))}
              {tables.length === 0 && <div className="col-span-4 text-center text-gray-600 py-8 text-sm">No tables configured</div>}
            </div>
          </div>
        </div>
      )}

      {/* ── Receipt Modal ──────────────────────────────────────────────────────── */}
      {receipt && (
        <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-50">
          <div className="bg-gray-900 border border-white/10 rounded-2xl p-6 w-96 shadow-2xl max-h-[90vh] overflow-y-auto">
            <div className="text-center mb-4">
              <CheckCircle size={32} className="mx-auto text-green-400 mb-2" />
              <h3 className="text-lg font-bold text-white">Sale Complete!</h3>
              <div className="text-sm text-gray-400">{receipt.sale_number}</div>
              <div className="text-xs text-gray-500">{receipt.created_at ? new Date(receipt.created_at).toLocaleString() : ''}</div>
            </div>

            {receipt.customer_name && (
              <div className="text-xs text-center text-violet-400 mb-3">Customer: {receipt.customer_name} &bull; Points earned: {receipt.points_earned || 0}</div>
            )}

            <div className="bg-gray-800 rounded-xl p-4 mb-4">
              <div className="space-y-1 mb-3">
                {receipt.items?.map((item: any, idx: number) => (
                  <div key={idx} className="flex justify-between text-xs">
                    <span className="text-gray-300">{item.product_name} × {item.qty}</span>
                    <span className="text-white">PKR {(item.line_total || item.qty * item.unit_price).toLocaleString()}</span>
                  </div>
                ))}
              </div>
              <div className="border-t border-white/10 pt-3 space-y-1">
                <div className="flex justify-between text-xs text-gray-400"><span>Subtotal</span><span>PKR {receipt.subtotal?.toLocaleString()}</span></div>
                {receipt.discount_amount > 0 && <div className="flex justify-between text-xs text-green-400"><span>Discount</span><span>-PKR {receipt.discount_amount?.toLocaleString()}</span></div>}
                {receipt.loyalty_redeemed > 0 && <div className="flex justify-between text-xs text-yellow-400"><span>Loyalty</span><span>-PKR {receipt.loyalty_redeemed?.toLocaleString()}</span></div>}
                <div className="flex justify-between font-bold text-white"><span>Total</span><span>PKR {receipt.total?.toLocaleString()}</span></div>
                <div className="flex justify-between text-xs text-gray-400"><span>Paid ({receipt.payment_method})</span><span>PKR {receipt.paid_amount?.toLocaleString()}</span></div>
                {receipt.change_amount > 0 && <div className="flex justify-between text-xs font-semibold text-green-400"><span>Change</span><span>PKR {receipt.change_amount?.toLocaleString()}</span></div>}
              </div>
            </div>

            <div className="flex gap-2 mb-3">
              <button onClick={() => window.print()} className="flex-1 bg-gray-800 hover:bg-gray-700 border border-white/10 text-xs text-gray-300 py-2 rounded-xl transition-colors">🖨️ Print</button>
              <button
                onClick={() => {
                  const text = encodeURIComponent(`Receipt: ${receipt.sale_number}\nTotal: PKR ${receipt.total}\nThank you!`);
                  window.open(`https://wa.me/?text=${text}`, '_blank');
                }}
                className="flex-1 bg-green-800/30 hover:bg-green-800/50 border border-green-700/30 text-xs text-green-400 py-2 rounded-xl transition-colors"
              >
                📱 WhatsApp
              </button>
            </div>
            <button onClick={() => setReceipt(null)} className="w-full bg-violet-600 hover:bg-violet-700 text-white font-semibold py-2.5 rounded-xl transition-colors text-sm">
              New Sale
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

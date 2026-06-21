'use client';

import { useState, useEffect } from 'react';
import { Search, Printer, Package, Plus, Minus } from 'lucide-react';
import { api } from '@/lib/api';
import { PageHeader } from '@/components/ui/PageHeader';
import { Button } from '@/components/ui/Button';

interface Product {
  id: string;
  name: string;
  sku: string;
  sale_price?: number;
}

interface SelectedProduct extends Product {
  qty: number;
}

const BARCODE_TYPES = ['Code128', 'QR Code', 'EAN-13'] as const;
const LABEL_SIZES = ['50x25mm', '40x20mm', 'Custom'] as const;

export default function BarcodesPage() {
  const [search, setSearch] = useState('');
  const [products, setProducts] = useState<Product[]>([]);
  const [selected, setSelected] = useState<SelectedProduct[]>([]);
  const [barcodeType, setBarcodeType] = useState<typeof BARCODE_TYPES[number]>('Code128');
  const [labelSize, setLabelSize] = useState<typeof LABEL_SIZES[number]>('50x25mm');
  const [searching, setSearching] = useState(false);

  useEffect(() => {
    if (!search.trim()) { setProducts([]); return; }
    setSearching(true);
    const timer = setTimeout(() => {
      api.get(`/inventory/products?search=${encodeURIComponent(search)}&page_size=10`)
        .then(r => setProducts(r.data?.items || r.data || []))
        .catch(() => setProducts([]))
        .finally(() => setSearching(false));
    }, 300);
    return () => clearTimeout(timer);
  }, [search]);

  function addProduct(p: Product) {
    setSelected(prev => {
      const exists = prev.find(s => s.id === p.id);
      if (exists) return prev.map(s => s.id === p.id ? { ...s, qty: s.qty + 1 } : s);
      return [...prev, { ...p, qty: 1 }];
    });
    setSearch('');
    setProducts([]);
  }

  function updateQty(id: string, delta: number) {
    setSelected(prev => prev.map(s => s.id === id ? { ...s, qty: Math.max(1, s.qty + delta) } : s));
  }

  function removeProduct(id: string) {
    setSelected(prev => prev.filter(s => s.id !== id));
  }

  function handlePrint() {
    window.print();
  }

  const totalLabels = selected.reduce((s, p) => s + p.qty, 0);

  return (
    <div>
      <PageHeader
        title="Barcode Generator"
        subtitle="Generate and print barcode labels for products"
        actions={
          selected.length > 0 ? (
            <Button variant="primary" icon={<Printer className="w-4 h-4" />} onClick={handlePrint}>
              Print {totalLabels} Label{totalLabels !== 1 ? 's' : ''}
            </Button>
          ) : undefined
        }
      />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Left: Config */}
        <div className="space-y-5">
          {/* Search products */}
          <div className="bg-gray-900/50 border border-white/10 rounded-2xl p-5">
            <h2 className="text-white font-semibold mb-4">Select Products</h2>
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
              <input
                value={search}
                onChange={e => setSearch(e.target.value)}
                placeholder="Search products by name or SKU..."
                className="w-full pl-9 pr-4 py-2 bg-gray-800 border border-white/10 rounded-lg text-white text-sm placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            {searching && <p className="text-gray-400 text-xs mt-2">Searching...</p>}
            {products.length > 0 && (
              <div className="mt-2 border border-white/10 rounded-lg overflow-hidden">
                {products.map(p => (
                  <button
                    key={p.id}
                    onClick={() => addProduct(p)}
                    className="w-full flex items-center gap-3 px-3 py-2.5 hover:bg-white/5 transition-colors text-left border-b border-white/5 last:border-0"
                  >
                    <Package className="w-4 h-4 text-gray-400 shrink-0" />
                    <div className="min-w-0">
                      <p className="text-white text-sm truncate">{p.name}</p>
                      <p className="text-gray-400 text-xs">{p.sku}</p>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Selected products */}
          {selected.length > 0 && (
            <div className="bg-gray-900/50 border border-white/10 rounded-2xl p-5">
              <h2 className="text-white font-semibold mb-4">Selected Products</h2>
              <div className="space-y-2">
                {selected.map(p => (
                  <div key={p.id} className="flex items-center gap-3 bg-gray-800 rounded-lg px-3 py-2.5">
                    <div className="flex-1 min-w-0">
                      <p className="text-white text-sm truncate">{p.name}</p>
                      <p className="text-gray-400 text-xs">{p.sku}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <button onClick={() => updateQty(p.id, -1)} className="w-6 h-6 rounded flex items-center justify-center hover:bg-white/10 text-gray-400">
                        <Minus className="w-3 h-3" />
                      </button>
                      <span className="text-white text-sm w-6 text-center">{p.qty}</span>
                      <button onClick={() => updateQty(p.id, 1)} className="w-6 h-6 rounded flex items-center justify-center hover:bg-white/10 text-gray-400">
                        <Plus className="w-3 h-3" />
                      </button>
                      <button onClick={() => removeProduct(p.id)} className="ml-1 text-gray-500 hover:text-red-400 text-xs">✕</button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Settings */}
          <div className="bg-gray-900/50 border border-white/10 rounded-2xl p-5">
            <h2 className="text-white font-semibold mb-4">Label Settings</h2>
            <div className="space-y-4">
              <div>
                <label className="block text-sm text-gray-400 mb-2">Barcode Type</label>
                <div className="flex gap-2 flex-wrap">
                  {BARCODE_TYPES.map(t => (
                    <button
                      key={t}
                      onClick={() => setBarcodeType(t)}
                      className={`px-3 py-1.5 rounded-lg text-sm font-medium border transition-colors ${barcodeType === t ? 'bg-blue-600 text-white border-blue-600' : 'bg-gray-800 text-gray-300 border-white/10 hover:border-white/20'}`}
                    >
                      {t}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <label className="block text-sm text-gray-400 mb-2">Label Size</label>
                <div className="flex gap-2 flex-wrap">
                  {LABEL_SIZES.map(s => (
                    <button
                      key={s}
                      onClick={() => setLabelSize(s)}
                      className={`px-3 py-1.5 rounded-lg text-sm font-medium border transition-colors ${labelSize === s ? 'bg-blue-600 text-white border-blue-600' : 'bg-gray-800 text-gray-300 border-white/10 hover:border-white/20'}`}
                    >
                      {s}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Right: Preview */}
        <div className="bg-gray-900/50 border border-white/10 rounded-2xl p-5">
          <h2 className="text-white font-semibold mb-4">Label Preview</h2>
          {selected.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 text-center">
              <Package className="w-10 h-10 text-gray-600 mb-3" />
              <p className="text-gray-400 text-sm">Select products to preview labels</p>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-3 preview-grid">
              {selected.slice(0, 4).map(p => (
                <div key={p.id} className="border-2 border-dashed border-gray-600 rounded-lg p-3 text-center bg-white/5">
                  <p className="text-white text-xs font-semibold truncate mb-2">{p.name}</p>
                  <div className="bg-gray-700 rounded px-2 py-3 mb-2 flex items-center justify-center">
                    {barcodeType === 'QR Code' ? (
                      <div className="w-14 h-14 bg-gray-600 rounded grid grid-cols-3 gap-0.5 p-1">
                        {Array.from({ length: 9 }).map((_, i) => (
                          <div key={i} className={`rounded-sm ${Math.random() > 0.5 ? 'bg-white' : 'bg-gray-800'}`} />
                        ))}
                      </div>
                    ) : (
                      <div className="flex gap-0.5 h-10">
                        {Array.from({ length: 20 }).map((_, i) => (
                          <div key={i} className="bg-white rounded-sm" style={{ width: `${Math.random() > 0.6 ? 2 : 1}px`, height: '100%' }} />
                        ))}
                      </div>
                    )}
                  </div>
                  <p className="text-gray-400 text-xs font-mono">{p.sku}</p>
                  {p.sale_price && <p className="text-gray-300 text-xs mt-0.5">PKR {p.sale_price}</p>}
                  <p className="text-gray-600 text-xs mt-1">{barcodeType} · {labelSize}</p>
                </div>
              ))}
              {selected.length > 4 && (
                <div className="col-span-2 text-center text-gray-400 text-sm py-2">
                  +{selected.length - 4} more products
                </div>
              )}
            </div>
          )}

          <p className="mt-4 text-gray-500 text-xs text-center">
            Install a barcode printer app or use browser print for thermal printers
          </p>
        </div>
      </div>

      {/* Print styles */}
      <style>{`
        @media print {
          body > * { display: none !important; }
          .print-labels { display: grid !important; }
          nav, header, aside { display: none !important; }
        }
      `}</style>
    </div>
  );
}

'use client';

import { useState, useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { PageHeader } from '@/components/ui/PageHeader';
import { DataTable } from '@/components/ui/DataTable';
import { Select } from '@/components/ui/FormField';
import { formatCurrency } from '@/lib/utils';
import { AlertTriangle, FileDown, Search, Boxes } from 'lucide-react';

export default function StockPage() {
  const [search, setSearch]       = useState('');
  const [warehouseFilter, setWH]  = useState('');

  // API returns a plain list (no pagination)
  const { data: rawLevels, isLoading } = useQuery({
    queryKey: ['stock-levels'],
    queryFn: () => api.get('/inventory/stock/levels').then(r => r.data),
  });

  const { data: warehouses } = useQuery({
    queryKey: ['warehouses-list'],
    queryFn: () => api.get('/inventory/warehouses').then(r => r.data),
  });

  const warehouseOpts = [
    { value: '', label: 'All Warehouses' },
    ...(warehouses?.items || warehouses || []).map((w: any) => ({ value: w.id, label: w.name })),
  ];

  // Client-side filter + search
  const levels: any[] = useMemo(() => {
    const list: any[] = Array.isArray(rawLevels) ? rawLevels : (rawLevels?.items || []);
    return list.filter(r => {
      const matchSearch = !search ||
        r.product_name?.toLowerCase().includes(search.toLowerCase()) ||
        r.product_sku?.toLowerCase().includes(search.toLowerCase());
      const matchWH = !warehouseFilter || r.warehouse_id === warehouseFilter;
      return matchSearch && matchWH;
    });
  }, [rawLevels, search, warehouseFilter]);

  const columns = [
    { key: 'product', header: 'Product', render: (r: any) => (
      <div>
        <p className="font-semibold text-gray-900">{r.product_name || '—'}</p>
        <p className="text-xs text-gray-400 font-mono">{r.product_sku || ''}</p>
      </div>
    )},
    { key: 'warehouse', header: 'Warehouse', render: (r: any) =>
      <span className="text-sm text-gray-600">{r.warehouse_name || '—'}</span>
    },
    { key: 'quantity_on_hand', header: 'On Hand', render: (r: any) => (
      <span className={`font-bold text-lg ${r.quantity_on_hand <= 0 ? 'text-red-500' : 'text-gray-900'}`}>
        {Number(r.quantity_on_hand).toLocaleString()}
        {r.quantity_on_hand <= 0 && <AlertTriangle className="inline w-3.5 h-3.5 ml-1 text-red-400" />}
      </span>
    )},
    { key: 'quantity_reserved', header: 'Reserved', render: (r: any) =>
      <span className="text-orange-500 font-medium">{Number(r.quantity_reserved).toLocaleString()}</span>
    },
    { key: 'quantity_available', header: 'Available', render: (r: any) => (
      <span className={`font-semibold ${Number(r.quantity_available) > 0 ? 'text-emerald-600' : 'text-red-500'}`}>
        {Number(r.quantity_available).toLocaleString()}
      </span>
    )},
    { key: 'average_cost', header: 'Avg Cost', render: (r: any) =>
      <span className="text-gray-500 text-sm">PKR {Number(r.average_cost).toLocaleString()}</span>
    },
    { key: 'value', header: 'Stock Value', render: (r: any) => (
      <span className="font-bold text-violet-600">
        PKR {(Number(r.quantity_on_hand) * Number(r.average_cost)).toLocaleString(undefined, { maximumFractionDigits: 0 })}
      </span>
    )},
  ];

  const totalValue = levels.reduce((s, r) => s + Number(r.quantity_on_hand) * Number(r.average_cost), 0);

  return (
    <div className="space-y-5">
      <PageHeader
        title="Stock Levels"
        subtitle={`${levels.length} products across all warehouses`}
        actions={
          <a href="/api/v1/reporting/reports/stock-valuation/pdf" target="_blank"
            className="flex items-center gap-2 border border-gray-200 text-gray-600 px-4 py-2 rounded-xl hover:bg-gray-50 transition-colors text-sm font-medium">
            <FileDown className="w-4 h-4" /> Export PDF
          </a>
        }
      />

      {/* Summary card */}
      {levels.length > 0 && (
        <div className="grid grid-cols-3 gap-4">
          <div className="bg-white rounded-xl border border-gray-100 p-4 shadow-sm">
            <p className="text-xs text-gray-400 uppercase tracking-wide">Total Products</p>
            <p className="text-2xl font-bold text-gray-900 mt-1">{levels.length}</p>
          </div>
          <div className="bg-white rounded-xl border border-gray-100 p-4 shadow-sm">
            <p className="text-xs text-gray-400 uppercase tracking-wide">Low / Zero Stock</p>
            <p className="text-2xl font-bold text-red-500 mt-1">{levels.filter(r => r.quantity_on_hand <= 0).length}</p>
          </div>
          <div className="bg-white rounded-xl border border-violet-100 p-4 shadow-sm" style={{ background: 'linear-gradient(135deg, #f5f3ff, #ede9fe)' }}>
            <p className="text-xs text-violet-500 uppercase tracking-wide">Total Stock Value</p>
            <p className="text-2xl font-bold text-violet-700 mt-1">PKR {totalValue.toLocaleString(undefined, { maximumFractionDigits: 0 })}</p>
          </div>
        </div>
      )}

      {/* Filters */}
      <div className="flex gap-3">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
          <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search product..."
            className="w-full pl-9 pr-4 py-2 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-violet-500" />
        </div>
        <Select value={warehouseFilter} onChange={e => setWH(e.target.value)}
          options={warehouseOpts} className="w-48" />
      </div>

      <DataTable columns={columns} data={levels} isLoading={isLoading}
        emptyMessage="No stock levels found. Add opening stock via Inventory → Adjustments."
        emptyIcon={<Boxes className="h-10 w-10" />} />
    </div>
  );
}

'use client';

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { PageHeader } from '@/components/ui/PageHeader';
import { DataTable } from '@/components/ui/DataTable';
import { Pagination } from '@/components/ui/Pagination';
import { formatCurrency, formatNumber } from '@/lib/utils';
import { AlertTriangle, FileDown } from 'lucide-react';

export default function StockPage() {
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');

  const { data, isLoading } = useQuery({
    queryKey: ['stock-levels', page, search],
    queryFn: async () => {
      const res = await api.get(`/inventory/stock/levels?page=${page}&page_size=20&search=${search}`);
      return res.data;
    },
  });

  const columns = [
    { key: 'product', header: 'Product', render: (row: any) => (
      <div>
        <p className="font-medium text-slate-900">{row.product?.name}</p>
        <p className="text-xs text-slate-400 font-mono">{row.product?.sku}</p>
      </div>
    )},
    { key: 'warehouse', header: 'Warehouse', render: (row: any) => row.warehouse?.name || '-' },
    { key: 'quantity_on_hand', header: 'On Hand', render: (row: any) => (
      <span className={row.quantity_on_hand <= (row.product?.reorder_point || 0) ? 'text-red-600 font-semibold' : ''}>
        {formatNumber(row.quantity_on_hand, 0)}
        {row.quantity_on_hand <= (row.product?.reorder_point || 0) && (
          <AlertTriangle className="inline w-3 h-3 ml-1 text-red-500" />
        )}
      </span>
    )},
    { key: 'quantity_reserved', header: 'Reserved', render: (row: any) => formatNumber(row.quantity_reserved, 0) },
    { key: 'quantity_available', header: 'Available', render: (row: any) => (
      <span className="font-semibold text-green-700">{formatNumber(row.quantity_available, 0)}</span>
    )},
    { key: 'average_cost', header: 'Avg Cost', render: (row: any) => formatCurrency(row.average_cost) },
    { key: 'value', header: 'Stock Value', render: (row: any) => (
      <span className="font-medium">{formatCurrency(row.quantity_on_hand * row.average_cost)}</span>
    )},
  ];

  return (
    <div>
      <PageHeader
        title="Stock Levels"
        subtitle="Real-time inventory across all warehouses"
        actions={
          <a
            href="/api/v1/reporting/reports/stock-valuation/pdf"
            target="_blank"
            className="flex items-center gap-2 border border-slate-200 text-slate-700 px-4 py-2 rounded-lg hover:bg-slate-50 transition-colors text-sm font-medium"
          >
            <FileDown className="w-4 h-4" /> Export PDF
          </a>
        }
      />

      <div className="mb-4">
        <input
          value={search}
          onChange={(e) => { setSearch(e.target.value); setPage(1); }}
          placeholder="Search products..."
          className="max-w-sm w-full px-4 py-2 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-violet-500"
        />
      </div>

      <DataTable columns={columns} data={data?.items || []} isLoading={isLoading} />
      <Pagination page={page} totalPages={data?.pages || 1} total={data?.total} onPageChange={setPage} />
    </div>
  );
}

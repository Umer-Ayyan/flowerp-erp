'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { PageHeader } from '@/components/ui/PageHeader';
import { DataTable } from '@/components/ui/DataTable';
import { Pagination } from '@/components/ui/Pagination';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { formatCurrency } from '@/lib/utils';
import { Plus, Search } from 'lucide-react';

export default function ProductsPage() {
  const router = useRouter();
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');

  const { data, isLoading } = useQuery({
    queryKey: ['products', page, search],
    queryFn: async () => {
      const res = await api.get(`/inventory/products?page=${page}&page_size=20&search=${search}`);
      return res.data;
    },
  });

  const columns = [
    { key: 'sku', header: 'SKU', render: (row: any) => <span className="font-mono text-xs">{row.sku}</span> },
    { key: 'name', header: 'Product Name', render: (row: any) => (
      <div>
        <p className="font-medium text-slate-900">{row.name}</p>
        {row.category?.name && <p className="text-xs text-slate-400">{row.category.name}</p>}
      </div>
    )},
    { key: 'sale_price', header: 'Sale Price', render: (row: any) => formatCurrency(row.sale_price) },
    { key: 'cost_price', header: 'Cost Price', render: (row: any) => formatCurrency(row.cost_price) },
    { key: 'tax_rate', header: 'Tax Rate', render: (row: any) => `${row.tax_rate}%` },
    { key: 'track_stock', header: 'Track Stock', render: (row: any) => (
      <StatusBadge status={row.track_stock ? 'ACTIVE' : 'INACTIVE'} />
    )},
    { key: 'is_active', header: 'Status', render: (row: any) => (
      <StatusBadge status={row.is_active ? 'ACTIVE' : 'INACTIVE'} />
    )},
  ];

  return (
    <div>
      <PageHeader
        title="Products"
        subtitle="Manage your product catalog"
        actions={
          <button
            onClick={() => router.push('/inventory/products/new')}
            className="flex items-center gap-2 bg-blue-800 text-white px-4 py-2 rounded-lg hover:bg-blue-900 transition-colors text-sm font-medium"
          >
            <Plus className="w-4 h-4" /> Add Product
          </button>
        }
      />

      <div className="mb-4">
        <div className="relative max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <input
            value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(1); }}
            placeholder="Search products..."
            className="w-full pl-9 pr-4 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>
      </div>

      <DataTable
        columns={columns}
        data={data?.items || []}
        isLoading={isLoading}
        onRowClick={(row) => router.push(`/inventory/products/${(row as any).id}`)}
      />
      <Pagination page={page} totalPages={data?.pages || 1} total={data?.total} onPageChange={setPage} />
    </div>
  );
}

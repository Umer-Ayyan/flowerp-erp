'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { PageHeader } from '@/components/ui/PageHeader';
import { DataTable } from '@/components/ui/DataTable';
import { Pagination } from '@/components/ui/Pagination';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { formatCurrency, formatDate } from '@/lib/utils';
import { Plus, Search } from 'lucide-react';

const STATUS_OPTIONS = ['', 'DRAFT', 'CONFIRMED', 'APPROVED', 'PICKING', 'PICKED', 'DISPATCHED', 'DELIVERED', 'CANCELLED'];

export default function SalesOrdersPage() {
  const router = useRouter();
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  const { data, isLoading } = useQuery({
    queryKey: ['sales-orders', page, search, statusFilter],
    queryFn: async () => {
      const params = new URLSearchParams({ page: String(page), page_size: '20' });
      if (search) params.set('search', search);
      if (statusFilter) params.set('status', statusFilter);
      return (await api.get(`/sales/orders?${params}`)).data;
    },
  });

  const columns = [
    { key: 'number', header: 'Order #', render: (row: any) => (
      <span className="font-mono text-sm font-semibold text-blue-800">{row.number}</span>
    )},
    { key: 'customer', header: 'Customer', render: (row: any) => row.customer?.name || '-' },
    { key: 'order_date', header: 'Date', render: (row: any) => formatDate(row.order_date) },
    { key: 'delivery_date', header: 'Delivery Date', render: (row: any) => row.delivery_date ? formatDate(row.delivery_date) : '-' },
    { key: 'total_amount', header: 'Total', render: (row: any) => formatCurrency(row.total_amount) },
    { key: 'status', header: 'Status', render: (row: any) => <StatusBadge status={row.status} /> },
  ];

  return (
    <div>
      <PageHeader
        title="Sales Orders"
        subtitle="Manage customer orders and fulfillment"
        actions={
          <button
            onClick={() => router.push('/sales/orders/new')}
            className="flex items-center gap-2 bg-blue-800 text-white px-4 py-2 rounded-lg hover:bg-blue-900 transition-colors text-sm font-medium"
          >
            <Plus className="w-4 h-4" /> New Order
          </button>
        }
      />
      <div className="mb-4 flex gap-3">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <input
            value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(1); }}
            placeholder="Search orders..."
            className="w-full pl-9 pr-4 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }}
          className="px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
        >
          {STATUS_OPTIONS.map((s) => <option key={s} value={s}>{s || 'All Statuses'}</option>)}
        </select>
      </div>
      <DataTable
        columns={columns}
        data={data?.items || []}
        isLoading={isLoading}
        onRowClick={(row) => router.push(`/sales/orders/${(row as any).id}`)}
      />
      <Pagination page={page} totalPages={data?.pages || 1} total={data?.total} onPageChange={setPage} />
    </div>
  );
}

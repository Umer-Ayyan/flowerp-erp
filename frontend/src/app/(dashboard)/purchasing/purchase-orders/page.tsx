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
import { Plus } from 'lucide-react';

export default function PurchaseOrdersPage() {
  const router = useRouter();
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');

  const { data, isLoading } = useQuery({
    queryKey: ['purchase-orders', page, search],
    queryFn: async () => {
      const res = await api.get(`/purchasing/purchase-orders?page=${page}&page_size=20&search=${search}`);
      return res.data;
    },
  });

  const columns = [
    { key: 'number', header: 'PO Number', render: (row: any) => (
      <span className="font-mono text-sm font-semibold text-blue-800">{row.number}</span>
    )},
    { key: 'vendor', header: 'Vendor', render: (row: any) => row.vendor?.name || '-' },
    { key: 'order_date', header: 'Order Date', render: (row: any) => formatDate(row.order_date) },
    { key: 'expected_date', header: 'Expected', render: (row: any) => row.expected_date ? formatDate(row.expected_date) : '-' },
    { key: 'total_amount', header: 'Total', render: (row: any) => formatCurrency(row.total_amount) },
    { key: 'status', header: 'Status', render: (row: any) => <StatusBadge status={row.status} /> },
  ];

  return (
    <div>
      <PageHeader
        title="Purchase Orders"
        subtitle="Manage procurement and supplier orders"
        actions={
          <button
            onClick={() => router.push('/purchasing/purchase-orders/new')}
            className="flex items-center gap-2 bg-blue-800 text-white px-4 py-2 rounded-lg hover:bg-blue-900 transition-colors text-sm font-medium"
          >
            <Plus className="w-4 h-4" /> New Purchase Order
          </button>
        }
      />
      <div className="mb-4">
        <input
          value={search}
          onChange={(e) => { setSearch(e.target.value); setPage(1); }}
          placeholder="Search by PO number..."
          className="max-w-sm w-full px-4 py-2 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-violet-500"
        />
      </div>
      <DataTable
        columns={columns}
        data={data?.items || []}
        isLoading={isLoading}
        onRowClick={(row) => router.push(`/purchasing/purchase-orders/${(row as any).id}`)}
      />
      <Pagination page={page} totalPages={data?.pages || 1} total={data?.total} onPageChange={setPage} />
    </div>
  );
}

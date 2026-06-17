'use client';

import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { PageHeader } from '@/components/ui/PageHeader';
import { DataTable } from '@/components/ui/DataTable';
import { Pagination } from '@/components/ui/Pagination';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { formatDate } from '@/lib/utils';
import { Search } from 'lucide-react';
import toast from 'react-hot-toast';

const STATUS_OPTIONS = ['', 'PENDING', 'OUT_FOR_DELIVERY', 'DELIVERED', 'FAILED'];

export default function DeliveriesPage() {
  const qc = useQueryClient();
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  const { data, isLoading } = useQuery({
    queryKey: ['deliveries', page, search, statusFilter],
    queryFn: async () => {
      const params = new URLSearchParams({ page: String(page), page_size: '20' });
      if (search) params.set('search', search);
      if (statusFilter) params.set('status', statusFilter);
      return (await api.get(`/distribution/deliveries?${params}`)).data;
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: string }) => api.patch(`/distribution/deliveries/${id}`, { status }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['deliveries'] }); toast.success('Status updated'); },
  });

  const columns = [
    { key: 'delivery_number', header: 'Delivery #', render: (row: any) => (
      <span className="font-mono text-sm font-semibold text-blue-800">{row.delivery_number || row.id.slice(0, 8)}</span>
    )},
    { key: 'order', header: 'Order', render: (row: any) => (
      <div>
        <p className="font-medium">{row.sales_order?.number}</p>
        <p className="text-xs text-slate-400">{row.sales_order?.customer?.name}</p>
      </div>
    )},
    { key: 'route', header: 'Route', render: (row: any) => row.route?.name || '-' },
    { key: 'driver', header: 'Driver', render: (row: any) => row.driver?.full_name || '-' },
    { key: 'planned_date', header: 'Planned Date', render: (row: any) => row.planned_date ? formatDate(row.planned_date) : '-' },
    { key: 'delivered_at', header: 'Delivered At', render: (row: any) => row.delivered_at ? formatDate(row.delivered_at) : '-' },
    { key: 'collected_amount', header: 'Collected', render: (row: any) => row.collected_amount ? `PKR ${Number(row.collected_amount).toLocaleString()}` : '-' },
    { key: 'status', header: 'Status', render: (row: any) => <StatusBadge status={row.status} /> },
    { key: 'actions', header: '', render: (row: any) => row.status === 'PENDING' ? (
      <button
        onClick={(e) => { e.stopPropagation(); updateMutation.mutate({ id: row.id, status: 'OUT_FOR_DELIVERY' }); }}
        className="text-xs bg-blue-100 text-blue-800 px-2 py-1 rounded-md hover:bg-blue-200"
      >
        Dispatch
      </button>
    ) : null },
  ];

  return (
    <div>
      <PageHeader title="Deliveries" subtitle="Track all customer deliveries" />
      <div className="mb-4 flex gap-3">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <input
            value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(1); }}
            placeholder="Search deliveries..."
            className="w-full pl-9 pr-4 py-2 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-violet-500"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }}
          className="px-3 py-2 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-violet-500"
        >
          {STATUS_OPTIONS.map((s) => <option key={s} value={s}>{s || 'All Statuses'}</option>)}
        </select>
      </div>
      <DataTable columns={columns} data={data?.items || []} isLoading={isLoading} />
      <Pagination page={page} totalPages={data?.pages || 1} total={data?.total} onPageChange={setPage} />
    </div>
  );
}

'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { PageHeader } from '@/components/ui/PageHeader';
import { DataTable } from '@/components/ui/DataTable';
import { Pagination } from '@/components/ui/Pagination';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { formatDate } from '@/lib/utils';
import { CheckCircle, Plus } from 'lucide-react';
import toast from 'react-hot-toast';

export default function GRNPage() {
  const router = useRouter();
  const qc = useQueryClient();
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');

  const { data, isLoading } = useQuery({
    queryKey: ['grns', page, search],
    queryFn: async () => (await api.get(`/purchasing/grn?page=${page}&page_size=20&search=${search}`)).data,
  });

  const confirmMutation = useMutation({
    mutationFn: (id: string) => api.post(`/purchasing/grn/${id}/confirm`),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['grns'] }); toast.success('GRN confirmed — stock updated'); },
    onError: (e: any) => toast.error(e.response?.data?.detail || 'Failed'),
  });

  const columns = [
    { key: 'number', header: 'GRN Number', render: (row: any) => (
      <span className="font-mono text-sm font-semibold text-blue-800">{row.number}</span>
    )},
    { key: 'vendor', header: 'Vendor', render: (row: any) => row.vendor?.name || '-' },
    { key: 'receipt_date', header: 'Receipt Date', render: (row: any) => formatDate(row.receipt_date) },
    { key: 'vendor_invoice_number', header: 'Vendor Invoice', render: (row: any) => row.vendor_invoice_number || '-' },
    { key: 'warehouse', header: 'Warehouse', render: (row: any) => row.warehouse?.name || '-' },
    { key: 'status', header: 'Status', render: (row: any) => <StatusBadge status={row.status} /> },
    { key: 'actions', header: '', render: (row: any) => row.status === 'DRAFT' ? (
      <button
        onClick={(e) => { e.stopPropagation(); confirmMutation.mutate(row.id); }}
        className="flex items-center gap-1 text-xs bg-green-100 text-green-800 px-2 py-1 rounded-md hover:bg-green-200"
      >
        <CheckCircle className="w-3 h-3" /> Confirm
      </button>
    ) : null },
  ];

  return (
    <div>
      <PageHeader
        title="Goods Receipts (GRN)"
        subtitle="Record and confirm incoming stock"
        actions={
          <button
            onClick={() => router.push('/purchasing/grn/new')}
            className="flex items-center gap-2 bg-blue-800 text-white px-4 py-2 rounded-lg hover:bg-blue-900 transition-colors text-sm font-medium"
          >
            <Plus className="w-4 h-4" /> New GRN
          </button>
        }
      />
      <div className="mb-4">
        <input
          value={search}
          onChange={(e) => { setSearch(e.target.value); setPage(1); }}
          placeholder="Search GRN number..."
          className="max-w-sm w-full px-4 py-2 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-violet-500"
        />
      </div>
      <DataTable columns={columns} data={data?.items || []} isLoading={isLoading} />
      <Pagination page={page} totalPages={data?.pages || 1} total={data?.total} onPageChange={setPage} />
    </div>
  );
}

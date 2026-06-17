'use client';

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { PageHeader } from '@/components/ui/PageHeader';
import { DataTable } from '@/components/ui/DataTable';
import { Pagination } from '@/components/ui/Pagination';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { formatCurrency, formatDate } from '@/lib/utils';
import { Search } from 'lucide-react';

export default function PaymentsPage() {
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');

  const { data, isLoading } = useQuery({
    queryKey: ['payments', page, search],
    queryFn: async () => (await api.get(`/finance/payments?page=${page}&page_size=20&search=${search}`)).data,
  });

  const columns = [
    { key: 'payment_number', header: 'Payment #', render: (row: any) => (
      <span className="font-mono text-sm font-semibold text-blue-800">{row.payment_number}</span>
    )},
    { key: 'payment_date', header: 'Date', render: (row: any) => formatDate(row.payment_date) },
    { key: 'payment_type', header: 'Type', render: (row: any) => (
      <span className={`text-xs font-medium px-2 py-0.5 rounded ${row.payment_type === 'receipt' ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'}`}>
        {row.payment_type === 'receipt' ? 'Receipt' : 'Payment'}
      </span>
    )},
    { key: 'amount', header: 'Amount', render: (row: any) => (
      <span className={`font-semibold ${row.payment_type === 'receipt' ? 'text-green-700' : 'text-red-700'}`}>
        {formatCurrency(row.amount)}
      </span>
    )},
    { key: 'payment_method', header: 'Method', render: (row: any) => row.payment_method?.replace('_', ' ').toUpperCase() },
    { key: 'reference', header: 'Reference', render: (row: any) => row.reference || '-' },
    { key: 'status', header: 'Status', render: (row: any) => <StatusBadge status={row.status} /> },
  ];

  return (
    <div>
      <PageHeader title="Payments" subtitle="Track customer receipts and vendor payments" />
      <div className="mb-4 relative max-w-sm">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
        <input
          value={search}
          onChange={(e) => { setSearch(e.target.value); setPage(1); }}
          placeholder="Search payments..."
          className="w-full pl-9 pr-4 py-2 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-violet-500"
        />
      </div>
      <DataTable columns={columns} data={data?.items || []} isLoading={isLoading} />
      <Pagination page={page} totalPages={data?.pages || 1} total={data?.total} onPageChange={setPage} />
    </div>
  );
}

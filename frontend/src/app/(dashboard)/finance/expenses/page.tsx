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

export default function ExpensesPage() {
  const router = useRouter();
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');

  const { data, isLoading } = useQuery({
    queryKey: ['expenses', page, search],
    queryFn: async () => (await api.get(`/finance/expenses?page=${page}&page_size=20&search=${search}`)).data,
  });

  const columns = [
    { key: 'expense_number', header: 'Expense #', render: (row: any) => (
      <span className="font-mono text-sm font-semibold">{row.expense_number}</span>
    )},
    { key: 'expense_date', header: 'Date', render: (row: any) => formatDate(row.expense_date) },
    { key: 'category', header: 'Category', render: (row: any) => row.category || '-' },
    { key: 'description', header: 'Description', render: (row: any) => (
      <span className="text-slate-600">{row.description}</span>
    )},
    { key: 'vendor', header: 'Vendor', render: (row: any) => row.vendor?.name || '-' },
    { key: 'total_amount', header: 'Amount', render: (row: any) => (
      <span className="font-semibold text-red-700">{formatCurrency(row.total_amount)}</span>
    )},
    { key: 'status', header: 'Status', render: (row: any) => <StatusBadge status={row.status} /> },
  ];

  return (
    <div>
      <PageHeader
        title="Expenses"
        subtitle="Track and approve company expenses"
        actions={
          <button
            onClick={() => router.push('/finance/expenses/new')}
            className="flex items-center gap-2 bg-blue-800 text-white px-4 py-2 rounded-lg hover:bg-blue-900 transition-colors text-sm font-medium"
          >
            <Plus className="w-4 h-4" /> Add Expense
          </button>
        }
      />
      <div className="mb-4 relative max-w-sm">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
        <input
          value={search}
          onChange={(e) => { setSearch(e.target.value); setPage(1); }}
          placeholder="Search expenses..."
          className="w-full pl-9 pr-4 py-2 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-violet-500"
        />
      </div>
      <DataTable columns={columns} data={data?.items || []} isLoading={isLoading} />
      <Pagination page={page} totalPages={data?.pages || 1} total={data?.total} onPageChange={setPage} />
    </div>
  );
}

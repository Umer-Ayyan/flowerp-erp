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
import { FileDown, Search } from 'lucide-react';
import { WhatsAppShare } from '@/components/WhatsAppShare';

const STATUS_OPTIONS = ['', 'DRAFT', 'ISSUED', 'PARTIALLY_PAID', 'PAID', 'OVERDUE', 'CANCELLED'];

export default function InvoicesPage() {
  const router = useRouter();
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  const { data, isLoading } = useQuery({
    queryKey: ['invoices', page, search, statusFilter],
    queryFn: async () => {
      const params = new URLSearchParams({ page: String(page), page_size: '20' });
      if (search) params.set('search', search);
      if (statusFilter) params.set('status', statusFilter);
      return (await api.get(`/sales/invoices?${params}`)).data;
    },
  });

  const columns = [
    { key: 'number', header: 'Invoice #', render: (row: any) => (
      <span className="font-mono text-sm font-semibold text-blue-800">{row.number}</span>
    )},
    { key: 'customer', header: 'Customer', render: (row: any) => row.customer?.name || '-' },
    { key: 'invoice_date', header: 'Invoice Date', render: (row: any) => formatDate(row.invoice_date) },
    { key: 'due_date', header: 'Due Date', render: (row: any) => {
      const isOverdue = row.status !== 'PAID' && new Date(row.due_date) < new Date();
      return <span className={isOverdue ? 'text-red-600 font-medium' : ''}>{formatDate(row.due_date)}</span>;
    }},
    { key: 'total_amount', header: 'Total', render: (row: any) => formatCurrency(row.total_amount) },
    { key: 'balance_due', header: 'Balance', render: (row: any) => (
      <span className={row.balance_due > 0 ? 'text-red-600 font-semibold' : 'text-green-600'}>
        {formatCurrency(row.balance_due)}
      </span>
    )},
    { key: 'status', header: 'Status', render: (row: any) => <StatusBadge status={row.status} /> },
    { key: 'pdf', header: '', render: (row: any) => (
      <div className="flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
        <a
          href={`/api/v1/sales/invoices/${row.id}/pdf`}
          target="_blank"
          className="p-1.5 hover:bg-slate-100 rounded text-slate-400 hover:text-slate-700"
          title="Download PDF"
        >
          <FileDown className="w-4 h-4" />
        </a>
        <WhatsAppShare
          phone={row.customer?.phone}
          message={`Invoice ${row.number}\nCustomer: ${row.customer?.name || ''}\nAmount: ${row.total_amount}\nDue: ${row.due_date}\n\nThank you for your business!`}
          label="Share"
        />
      </div>
    )},
  ];

  return (
    <div>
      <PageHeader title="Invoices" subtitle="Track customer invoices and payments" />
      <div className="mb-4 flex gap-3">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <input
            value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(1); }}
            placeholder="Search invoices..."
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
      <DataTable
        columns={columns}
        data={data?.items || []}
        isLoading={isLoading}
        onRowClick={(row) => router.push(`/sales/invoices/${(row as any).id}`)}
      />
      <Pagination page={page} totalPages={data?.pages || 1} total={data?.total} onPageChange={setPage} />
    </div>
  );
}

'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { PageHeader } from '@/components/ui/PageHeader';
import { DataTable } from '@/components/ui/DataTable';
import { Pagination } from '@/components/ui/Pagination';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { Plus, Search } from 'lucide-react';

export default function VendorsPage() {
  const router = useRouter();
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');

  const { data, isLoading } = useQuery({
    queryKey: ['vendors', page, search],
    queryFn: async () => {
      const res = await api.get(`/purchasing/vendors?page=${page}&page_size=20&search=${search}`);
      return res.data;
    },
  });

  const columns = [
    { key: 'name', header: 'Vendor Name', render: (row: any) => (
      <span className="font-medium text-slate-900">{row.name}</span>
    )},
    { key: 'email', header: 'Email', render: (row: any) => row.email || '-' },
    { key: 'phone', header: 'Phone', render: (row: any) => row.phone || '-' },
    { key: 'city', header: 'City', render: (row: any) => row.city || '-' },
    { key: 'payment_terms_days', header: 'Payment Terms', render: (row: any) => `${row.payment_terms_days || 30} days` },
    { key: 'is_active', header: 'Status', render: (row: any) => <StatusBadge status={row.is_active ? 'ACTIVE' : 'INACTIVE'} /> },
  ];

  return (
    <div>
      <PageHeader
        title="Vendors"
        subtitle="Manage your supplier list"
        actions={
          <button
            onClick={() => router.push('/purchasing/vendors/new')}
            className="flex items-center gap-2 bg-blue-800 text-white px-4 py-2 rounded-lg hover:bg-blue-900 transition-colors text-sm font-medium"
          >
            <Plus className="w-4 h-4" /> Add Vendor
          </button>
        }
      />
      <div className="mb-4 relative max-w-sm">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
        <input
          value={search}
          onChange={(e) => { setSearch(e.target.value); setPage(1); }}
          placeholder="Search vendors..."
          className="w-full pl-9 pr-4 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
        />
      </div>
      <DataTable
        columns={columns}
        data={data?.items || []}
        isLoading={isLoading}
        onRowClick={(row) => router.push(`/purchasing/vendors/${(row as any).id}`)}
      />
      <Pagination page={page} totalPages={data?.pages || 1} total={data?.total} onPageChange={setPage} />
    </div>
  );
}

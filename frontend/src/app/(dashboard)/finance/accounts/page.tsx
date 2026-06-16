'use client';

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { PageHeader } from '@/components/ui/PageHeader';
import { DataTable } from '@/components/ui/DataTable';
import { formatCurrency } from '@/lib/utils';
import { Plus } from 'lucide-react';

export default function AccountsPage() {
  const [typeFilter, setTypeFilter] = useState('');

  const { data, isLoading } = useQuery({
    queryKey: ['accounts', typeFilter],
    queryFn: async () => {
      const params = typeFilter ? `?account_type=${typeFilter}` : '';
      return (await api.get(`/finance/accounts${params}`)).data;
    },
  });

  const ACCOUNT_TYPES = ['', 'ASSET', 'LIABILITY', 'EQUITY', 'REVENUE', 'EXPENSE'];

  const columns = [
    { key: 'code', header: 'Code', render: (row: any) => <span className="font-mono text-sm">{row.code}</span> },
    { key: 'name', header: 'Account Name', render: (row: any) => (
      <div>
        <p className={`font-medium ${row.parent_id ? 'pl-4 text-slate-700' : 'text-slate-900'}`}>{row.name}</p>
        {row.sub_type && <p className="text-xs text-slate-400 pl-4">{row.sub_type}</p>}
      </div>
    )},
    { key: 'account_type', header: 'Type', render: (row: any) => (
      <span className="text-xs font-medium px-2 py-0.5 rounded bg-slate-100 text-slate-700">{row.account_type}</span>
    )},
    { key: 'currency', header: 'Currency', render: (row: any) => row.currency || 'PKR' },
    { key: 'is_active', header: 'Active', render: (row: any) => (
      <span className={`text-xs ${row.is_active ? 'text-green-600' : 'text-slate-400'}`}>
        {row.is_active ? '● Active' : '○ Inactive'}
      </span>
    )},
  ];

  return (
    <div>
      <PageHeader
        title="Chart of Accounts"
        subtitle="Manage your accounting structure"
        actions={
          <button className="flex items-center gap-2 bg-blue-800 text-white px-4 py-2 rounded-lg hover:bg-blue-900 transition-colors text-sm font-medium">
            <Plus className="w-4 h-4" /> Add Account
          </button>
        }
      />
      <div className="mb-4 flex gap-3">
        {ACCOUNT_TYPES.map((t) => (
          <button
            key={t}
            onClick={() => setTypeFilter(t)}
            className={`px-3 py-1.5 text-sm rounded-lg border transition-colors ${typeFilter === t ? 'bg-blue-800 text-white border-blue-800' : 'border-slate-200 text-slate-600 hover:bg-slate-50'}`}
          >
            {t || 'All'}
          </button>
        ))}
      </div>
      <DataTable columns={columns} data={data?.items || data || []} isLoading={isLoading} />
    </div>
  );
}

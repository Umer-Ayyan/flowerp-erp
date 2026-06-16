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

export default function EmployeesPage() {
  const router = useRouter();
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');

  const { data, isLoading } = useQuery({
    queryKey: ['employees', page, search],
    queryFn: async () => (await api.get(`/hr/employees?page=${page}&page_size=20&search=${search}`)).data,
  });

  const columns = [
    { key: 'employee_code', header: 'Code', render: (row: any) => <span className="font-mono text-xs">{row.employee_code}</span> },
    { key: 'name', header: 'Employee', render: (row: any) => (
      <div>
        <p className="font-medium text-slate-900">{row.first_name} {row.last_name}</p>
        <p className="text-xs text-slate-400">{row.designation}</p>
      </div>
    )},
    { key: 'department', header: 'Department', render: (row: any) => row.department || '-' },
    { key: 'email', header: 'Email', render: (row: any) => row.work_email || row.email || '-' },
    { key: 'phone', header: 'Phone', render: (row: any) => row.phone || '-' },
    { key: 'basic_salary', header: 'Basic Salary', render: (row: any) => formatCurrency(row.basic_salary) },
    { key: 'employment_type', header: 'Type', render: (row: any) => (
      <span className="text-xs font-medium px-2 py-0.5 rounded bg-blue-50 text-blue-700">{row.employment_type}</span>
    )},
    { key: 'status', header: 'Status', render: (row: any) => <StatusBadge status={row.status} /> },
  ];

  return (
    <div>
      <PageHeader
        title="Employees"
        subtitle="Manage your workforce"
        actions={
          <button
            onClick={() => router.push('/hr/employees/new')}
            className="flex items-center gap-2 bg-blue-800 text-white px-4 py-2 rounded-lg hover:bg-blue-900 transition-colors text-sm font-medium"
          >
            <Plus className="w-4 h-4" /> Add Employee
          </button>
        }
      />
      <div className="mb-4 relative max-w-sm">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
        <input
          value={search}
          onChange={(e) => { setSearch(e.target.value); setPage(1); }}
          placeholder="Search employees..."
          className="w-full pl-9 pr-4 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
        />
      </div>
      <DataTable
        columns={columns}
        data={data?.items || []}
        isLoading={isLoading}
        onRowClick={(row) => router.push(`/hr/employees/${(row as any).id}`)}
      />
      <Pagination page={page} totalPages={data?.pages || 1} total={data?.total} onPageChange={setPage} />
    </div>
  );
}

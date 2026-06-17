'use client';

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { PageHeader } from '@/components/ui/PageHeader';
import { DataTable } from '@/components/ui/DataTable';
import { Pagination } from '@/components/ui/Pagination';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { formatDate } from '@/lib/utils';

export default function AttendancePage() {
  const [page, setPage] = useState(1);
  const today = new Date().toISOString().split('T')[0];
  const [date, setDate] = useState(today);

  const { data, isLoading } = useQuery({
    queryKey: ['attendance', page, date],
    queryFn: async () => (await api.get(`/hr/attendance?page=${page}&page_size=20&date=${date}`)).data,
  });

  const columns = [
    { key: 'employee', header: 'Employee', render: (row: any) => (
      <div>
        <p className="font-medium">{row.employee?.first_name} {row.employee?.last_name}</p>
        <p className="text-xs text-slate-400">{row.employee?.employee_code}</p>
      </div>
    )},
    { key: 'date', header: 'Date', render: (row: any) => formatDate(row.date) },
    { key: 'check_in', header: 'Check In', render: (row: any) => row.check_in ? row.check_in.slice(11, 16) : '—' },
    { key: 'check_out', header: 'Check Out', render: (row: any) => row.check_out ? row.check_out.slice(11, 16) : '—' },
    { key: 'working_hours', header: 'Hours', render: (row: any) => row.working_hours ? `${Number(row.working_hours).toFixed(1)}h` : '—' },
    { key: 'late_minutes', header: 'Late', render: (row: any) => row.late_minutes > 0 ? (
      <span className="text-orange-600">{row.late_minutes} min</span>
    ) : <span className="text-green-600">On time</span> },
    { key: 'status', header: 'Status', render: (row: any) => <StatusBadge status={row.status} /> },
  ];

  return (
    <div>
      <PageHeader title="Attendance" subtitle="Daily employee attendance records" />
      <div className="mb-4 flex gap-4 items-center">
        <div>
          <label className="block text-xs font-medium text-slate-500 mb-1">Date</label>
          <input
            type="date"
            value={date}
            onChange={(e) => { setDate(e.target.value); setPage(1); }}
            max={today}
            className="px-3 py-2 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-violet-500"
          />
        </div>
      </div>
      <DataTable columns={columns} data={data?.items || []} isLoading={isLoading} />
      <Pagination page={page} totalPages={data?.pages || 1} total={data?.total} onPageChange={setPage} />
    </div>
  );
}

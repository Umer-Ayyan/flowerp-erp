'use client';

import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { PageHeader } from '@/components/ui/PageHeader';
import { DataTable } from '@/components/ui/DataTable';
import { Pagination } from '@/components/ui/Pagination';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { formatCurrency, formatDate } from '@/lib/utils';
import { Plus, Play } from 'lucide-react';
import toast from 'react-hot-toast';

export default function PayrollPage() {
  const qc = useQueryClient();
  const [page, setPage] = useState(1);
  const [showCreate, setShowCreate] = useState(false);
  const [period, setPeriod] = useState('');

  const { data, isLoading } = useQuery({
    queryKey: ['payroll-runs', page],
    queryFn: async () => (await api.get(`/hr/payroll?page=${page}&page_size=20`)).data,
  });

  const createMutation = useMutation({
    mutationFn: () => api.post('/hr/payroll/runs', { period_start: period + '-01', period_end: new Date(period + '-01').toISOString().split('T')[0] }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['payroll-runs'] }); setShowCreate(false); toast.success('Payroll run created'); },
    onError: (e: any) => toast.error(e.response?.data?.detail || 'Failed'),
  });

  const processMutation = useMutation({
    mutationFn: (id: string) => api.post(`/hr/payroll/runs/${id}/process`),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['payroll-runs'] }); toast.success('Payroll processed'); },
    onError: (e: any) => toast.error(e.response?.data?.detail || 'Failed'),
  });

  const columns = [
    { key: 'run_number', header: 'Run #', render: (row: any) => <span className="font-mono text-sm font-semibold">{row.run_number}</span> },
    { key: 'period_start', header: 'Period', render: (row: any) => `${formatDate(row.period_start)} — ${formatDate(row.period_end)}` },
    { key: 'employee_count', header: 'Employees', render: (row: any) => row.payslips?.length || 0 },
    { key: 'total_gross', header: 'Gross Salary', render: (row: any) => formatCurrency(row.total_gross || 0) },
    { key: 'total_deductions', header: 'Deductions', render: (row: any) => formatCurrency(row.total_deductions || 0) },
    { key: 'total_net', header: 'Net Payable', render: (row: any) => (
      <span className="font-bold text-blue-800">{formatCurrency(row.total_net || 0)}</span>
    )},
    { key: 'status', header: 'Status', render: (row: any) => <StatusBadge status={row.status} /> },
    { key: 'actions', header: '', render: (row: any) => row.status === 'DRAFT' ? (
      <button
        onClick={(e) => { e.stopPropagation(); processMutation.mutate(row.id); }}
        className="flex items-center gap-1 text-xs bg-blue-100 text-blue-800 px-2 py-1 rounded-md hover:bg-blue-200"
      >
        <Play className="w-3 h-3" /> Process
      </button>
    ) : null },
  ];

  return (
    <div>
      <PageHeader
        title="Payroll"
        subtitle="Process monthly employee payroll"
        actions={
          <button
            onClick={() => setShowCreate(true)}
            className="flex items-center gap-2 bg-blue-800 text-white px-4 py-2 rounded-lg hover:bg-blue-900 transition-colors text-sm font-medium"
          >
            <Plus className="w-4 h-4" /> New Payroll Run
          </button>
        }
      />
      <DataTable columns={columns} data={data?.items || []} isLoading={isLoading} />
      <Pagination page={page} totalPages={data?.pages || 1} total={data?.total} onPageChange={setPage} />

      {showCreate && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50">
          <div className="bg-white rounded-2xl p-6 w-full max-w-md">
            <h3 className="text-lg font-bold mb-4">Create Payroll Run</h3>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Payroll Period</label>
              <input
                type="month"
                value={period}
                onChange={(e) => setPeriod(e.target.value)}
                className="w-full px-3 py-2 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-violet-500"
              />
            </div>
            <div className="flex gap-3 mt-6">
              <button onClick={() => setShowCreate(false)} className="flex-1 px-4 py-2 border border-slate-200 rounded-lg text-sm hover:bg-slate-50">Cancel</button>
              <button
                onClick={() => createMutation.mutate()}
                disabled={!period || createMutation.isPending}
                className="flex-1 px-4 py-2 bg-blue-800 text-white rounded-lg text-sm font-medium disabled:opacity-50"
              >
                {createMutation.isPending ? 'Creating...' : 'Create'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

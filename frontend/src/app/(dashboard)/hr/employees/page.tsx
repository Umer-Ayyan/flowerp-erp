'use client';

import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api, getErrorMessage } from '@/lib/api';
import { PageHeader } from '@/components/ui/PageHeader';
import { DataTable } from '@/components/ui/DataTable';
import { Pagination } from '@/components/ui/Pagination';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { Modal } from '@/components/ui/Modal';
import { FormField, Input, Select } from '@/components/ui/FormField';
import { Plus, Search, Pencil } from 'lucide-react';
import toast from 'react-hot-toast';

const emptyForm = { first_name: '', last_name: '', email: '', phone: '', cnic: '', department_id: '', designation_id: '', employment_type: 'full_time', basic_salary: '', join_date: '', bank_account: '' };

export default function EmployeesPage() {
  const qc = useQueryClient();
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [modal, setModal] = useState<'create' | 'edit' | null>(null);
  const [selected, setSelected] = useState<any>(null);
  const [form, setForm] = useState({ ...emptyForm });

  const { data, isLoading } = useQuery({
    queryKey: ['employees', page, search],
    queryFn: () => api.get(`/hr/employees?page=${page}&page_size=20&search=${search}`).then(r => r.data),
  });

  const { data: departments } = useQuery({
    queryKey: ['departments'],
    queryFn: () => api.get('/hr/departments').then(r => r.data),
  });

  const save = useMutation({
    mutationFn: (p: any) => modal === 'create' ? api.post('/hr/employees', p) : api.patch(`/hr/employees/${selected.id}`, p),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['employees'] }); toast.success(modal === 'create' ? 'Employee added' : 'Employee updated'); closeModal(); },
    onError: (e: any) => toast.error(getErrorMessage(e)),
  });

  const openCreate = () => { setForm({ ...emptyForm }); setModal('create'); };
  const openEdit = (r: any) => {
    setSelected(r);
    setForm({ first_name: r.first_name, last_name: r.last_name, email: r.email || '', phone: r.phone || '', cnic: r.cnic || '', department_id: r.department_id || '', designation_id: r.designation_id || '', employment_type: r.employment_type || 'full_time', basic_salary: String(r.basic_salary || ''), join_date: r.join_date?.split('T')[0] || '', bank_account: r.bank_account || '' });
    setModal('edit');
  };
  const closeModal = () => { setModal(null); setSelected(null); };
  const f = (k: string) => (e: any) => setForm(p => ({ ...p, [k]: e.target.value }));

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    save.mutate({ ...form, basic_salary: parseFloat(form.basic_salary) });
  };

  const deptOptions = (departments?.items || departments || []).map((d: any) => ({ value: d.id, label: d.name }));
  const empTypeOptions = [
    { value: 'full_time', label: 'Full Time' },
    { value: 'part_time', label: 'Part Time' },
    { value: 'contract', label: 'Contract' },
  ];

  const columns = [
    { key: 'emp_code', header: 'Code', render: (r: any) => <span className="font-mono text-xs bg-gray-100 px-2 py-0.5 rounded">{r.employee_code || r.emp_code || '—'}</span> },
    { key: 'name', header: 'Employee', render: (r: any) => <div><p className="font-medium">{r.first_name} {r.last_name}</p><p className="text-xs text-gray-400">{r.department?.name || '—'}</p></div> },
    { key: 'phone', header: 'Phone', render: (r: any) => r.phone || '—' },
    { key: 'employment_type', header: 'Type', render: (r: any) => <span className="capitalize text-xs">{(r.employment_type || '').replace('_', ' ')}</span> },
    { key: 'basic_salary', header: 'Salary', render: (r: any) => `PKR ${Number(r.basic_salary || 0).toLocaleString()}` },
    { key: 'status', header: 'Status', render: (r: any) => <StatusBadge status={r.is_active !== false ? 'ACTIVE' : 'INACTIVE'} /> },
    { key: 'actions', header: '', render: (r: any) => (
      <div className="flex gap-2 justify-end" onClick={(e: any) => e.stopPropagation()}>
        <button onClick={() => openEdit(r)} className="p-1.5 hover:bg-violet-50 text-violet-600 rounded-lg"><Pencil className="h-4 w-4" /></button>
      </div>
    )},
  ];

  return (
    <div className="space-y-4">
      <PageHeader title="Employees" subtitle={`${data?.total || 0} employees`}
        actions={<button onClick={openCreate} className="flex items-center gap-2 bg-violet-600 text-white px-4 py-2 rounded-xl hover:bg-violet-700 text-sm font-medium"><Plus className="h-4 w-4" /> Add Employee</button>} />
      <div className="relative max-w-sm">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
        <input value={search} onChange={e => { setSearch(e.target.value); setPage(1); }} placeholder="Search employees..."
          className="w-full pl-9 pr-4 py-2 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-violet-500" />
      </div>
      <DataTable columns={columns} data={data?.items || []} isLoading={isLoading} />
      <Pagination page={page} totalPages={data?.pages || 1} total={data?.total} onPageChange={setPage} />

      <Modal open={!!modal} onClose={closeModal} title={modal === 'create' ? 'Add Employee' : 'Edit Employee'} size="lg">
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <FormField label="First Name" required><Input value={form.first_name} onChange={f('first_name')} required /></FormField>
            <FormField label="Last Name" required><Input value={form.last_name} onChange={f('last_name')} required /></FormField>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <FormField label="Phone"><Input value={form.phone} onChange={f('phone')} placeholder="03xx-xxxxxxx" /></FormField>
            <FormField label="Email"><Input type="email" value={form.email} onChange={f('email')} /></FormField>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <FormField label="CNIC"><Input value={form.cnic} onChange={f('cnic')} placeholder="XXXXX-XXXXXXX-X" /></FormField>
            <FormField label="Join Date"><Input type="date" value={form.join_date} onChange={f('join_date')} /></FormField>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <FormField label="Department">
              <Select value={form.department_id} onChange={f('department_id')} options={deptOptions} placeholder="Select department" />
            </FormField>
            <FormField label="Employment Type">
              <Select value={form.employment_type} onChange={f('employment_type')} options={empTypeOptions} />
            </FormField>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <FormField label="Basic Salary (PKR)" required><Input type="number" value={form.basic_salary} onChange={f('basic_salary')} required /></FormField>
            <FormField label="Bank Account"><Input value={form.bank_account} onChange={f('bank_account')} placeholder="Account number" /></FormField>
          </div>
          <div className="flex justify-end gap-3 pt-2">
            <button type="button" onClick={closeModal} className="px-4 py-2 text-sm border border-gray-300 rounded-lg hover:bg-gray-50">Cancel</button>
            <button type="submit" disabled={save.isPending} className="px-4 py-2 text-sm bg-violet-600 text-white rounded-xl hover:bg-violet-700 disabled:opacity-50">
              {save.isPending ? 'Saving...' : modal === 'create' ? 'Add Employee' : 'Save'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

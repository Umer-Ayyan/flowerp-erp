'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { api } from '@/lib/api';
import { PageHeader } from '@/components/ui/PageHeader';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { Plus, Pencil, DollarSign } from 'lucide-react';
import toast from 'react-hot-toast';

const emptyForm = {
  name: '', subject: '', phone: '', email: '', qualification: '',
  join_date: '', salary: '', status: 'active',
};

const statusColor: Record<string, string> = {
  active: 'bg-green-500/20 text-green-300',
  inactive: 'bg-red-500/20 text-red-300',
};

export default function TeachersPage() {
  const router = useRouter();
  const [teachers, setTeachers] = useState<any[]>([]);
  const [showModal, setShowModal] = useState(false);
  const [editTeacher, setEditTeacher] = useState<any | null>(null);
  const [form, setForm] = useState({ ...emptyForm });
  const [loading, setLoading] = useState(false);

  const fetchTeachers = () => {
    api.get('/school/teachers').then(r => setTeachers(r.data || []));
  };

  useEffect(() => { fetchTeachers(); }, []);

  const openAdd = () => { setEditTeacher(null); setForm({ ...emptyForm }); setShowModal(true); };
  const openEdit = (t: any) => {
    setEditTeacher(t);
    setForm({
      name: t.name || '', subject: t.subject || '', phone: t.phone || '',
      email: t.email || '', qualification: t.qualification || '',
      join_date: t.join_date || '', salary: String(t.salary || ''), status: t.status || 'active',
    });
    setShowModal(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const payload = { ...form, salary: parseFloat(form.salary) || 0 };
      if (editTeacher) {
        await api.put(`/school/teachers/${editTeacher.id}`, payload);
        toast.success('Teacher updated');
      } else {
        await api.post('/school/teachers', payload);
        toast.success('Teacher added');
      }
      setShowModal(false);
      fetchTeachers();
    } catch {
      toast.error('Failed to save teacher');
    } finally {
      setLoading(false);
    }
  };

  const set = (k: string, v: string) => setForm(f => ({ ...f, [k]: v }));

  return (
    <div className="p-6 space-y-6">
      <PageHeader
        title="Teachers"
        actions={
          <Button onClick={openAdd}>
            <Plus size={15} className="mr-1" /> Add Teacher
          </Button>
        }
      />

      <div className="bg-white border border-gray-200 rounded-xl overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-gray-200 text-gray-400 text-xs uppercase">
              <th className="px-4 py-3 text-left">TCH #</th>
              <th className="px-4 py-3 text-left">Name</th>
              <th className="px-4 py-3 text-left">Subject</th>
              <th className="px-4 py-3 text-left">Qualification</th>
              <th className="px-4 py-3 text-left">Phone</th>
              <th className="px-4 py-3 text-left">Salary</th>
              <th className="px-4 py-3 text-left">Status</th>
              <th className="px-4 py-3 text-left">Actions</th>
            </tr>
          </thead>
          <tbody>
            {teachers.length === 0 ? (
              <tr><td colSpan={8} className="px-4 py-8 text-center text-gray-500">No teachers yet</td></tr>
            ) : teachers.map((t: any) => (
              <tr key={t.id} className="border-b border-gray-200 hover:bg-gray-50">
                <td className="px-4 py-3 font-mono text-gray-700">{t.teacher_number}</td>
                <td className="px-4 py-3 text-[#101828] font-medium">{t.name}</td>
                <td className="px-4 py-3 text-gray-700">{t.subject || '—'}</td>
                <td className="px-4 py-3 text-gray-400">{t.qualification || '—'}</td>
                <td className="px-4 py-3 text-gray-400">{t.phone || '—'}</td>
                <td className="px-4 py-3 text-gray-700">PKR {t.salary?.toLocaleString()}</td>
                <td className="px-4 py-3">
                  <span className={`px-2 py-1 rounded-full text-xs font-medium ${statusColor[t.status] || 'bg-gray-100 text-gray-300'}`}>
                    {t.status}
                  </span>
                </td>
                <td className="px-4 py-3 flex items-center gap-2">
                  <button onClick={() => openEdit(t)} className="p-1.5 rounded-lg hover:bg-gray-100 text-gray-400 hover:text-[#101828]">
                    <Pencil size={14} />
                  </button>
                  <button onClick={() => router.push(`/school/payroll?teacher_id=${t.id}`)}
                    className="p-1.5 rounded-lg hover:bg-gray-100 text-gray-400 hover:text-yellow-400" title="View Payroll">
                    <DollarSign size={14} />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <Modal open={showModal} onClose={() => setShowModal(false)} title={editTeacher ? 'Edit Teacher' : 'Add Teacher'}>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div className="col-span-2">
              <label className="block text-sm text-gray-400 mb-1">Full Name *</label>
              <input required value={form.name} onChange={e => set('name', e.target.value)}
                className="w-full px-3 py-2 bg-white border border-gray-200 rounded-lg text-[#101828] text-sm focus:outline-none focus:border-blue-500" />
            </div>
            <div>
              <label className="block text-sm text-gray-400 mb-1">Subject</label>
              <input value={form.subject} onChange={e => set('subject', e.target.value)}
                className="w-full px-3 py-2 bg-white border border-gray-200 rounded-lg text-[#101828] text-sm focus:outline-none focus:border-blue-500" />
            </div>
            <div>
              <label className="block text-sm text-gray-400 mb-1">Phone</label>
              <input value={form.phone} onChange={e => set('phone', e.target.value)}
                className="w-full px-3 py-2 bg-white border border-gray-200 rounded-lg text-[#101828] text-sm focus:outline-none focus:border-blue-500" />
            </div>
            <div>
              <label className="block text-sm text-gray-400 mb-1">Email</label>
              <input type="email" value={form.email} onChange={e => set('email', e.target.value)}
                className="w-full px-3 py-2 bg-white border border-gray-200 rounded-lg text-[#101828] text-sm focus:outline-none focus:border-blue-500" />
            </div>
            <div>
              <label className="block text-sm text-gray-400 mb-1">Qualification</label>
              <input value={form.qualification} onChange={e => set('qualification', e.target.value)}
                className="w-full px-3 py-2 bg-white border border-gray-200 rounded-lg text-[#101828] text-sm focus:outline-none focus:border-blue-500" />
            </div>
            <div>
              <label className="block text-sm text-gray-400 mb-1">Join Date</label>
              <input type="date" value={form.join_date} onChange={e => set('join_date', e.target.value)}
                className="w-full px-3 py-2 bg-white border border-gray-200 rounded-lg text-[#101828] text-sm focus:outline-none focus:border-blue-500" />
            </div>
            <div>
              <label className="block text-sm text-gray-400 mb-1">Monthly Salary</label>
              <input type="number" value={form.salary} onChange={e => set('salary', e.target.value)}
                className="w-full px-3 py-2 bg-white border border-gray-200 rounded-lg text-[#101828] text-sm focus:outline-none focus:border-blue-500" />
            </div>
            <div>
              <label className="block text-sm text-gray-400 mb-1">Status</label>
              <select value={form.status} onChange={e => set('status', e.target.value)}
                className="w-full px-3 py-2 bg-white border border-gray-200 rounded-lg text-[#101828] text-sm focus:outline-none focus:border-blue-500">
                <option value="active">Active</option>
                <option value="inactive">Inactive</option>
              </select>
            </div>
          </div>
          <div className="flex justify-end gap-3 pt-2">
            <Button type="button" variant="ghost" onClick={() => setShowModal(false)}>Cancel</Button>
            <Button type="submit" disabled={loading}>{loading ? 'Saving...' : editTeacher ? 'Update' : 'Add Teacher'}</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

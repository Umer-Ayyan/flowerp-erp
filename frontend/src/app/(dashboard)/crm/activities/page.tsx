'use client';

import { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useSearchParams } from 'next/navigation';
import { api, getErrorMessage } from '@/lib/api';
import { formatDate } from '@/lib/utils';
import { Modal } from '@/components/ui/Modal';
import { FormField, Input, Select, Textarea } from '@/components/ui/FormField';
import { motion } from 'framer-motion';
import toast from 'react-hot-toast';
import {
  Plus, Phone, Users, Mail, CheckSquare, FileText,
  Clock, Calendar, AlertCircle, CheckCircle2, Activity,
  Filter, ChevronDown, ChevronRight,
} from 'lucide-react';

const ACTIVITY_TYPES = ['call', 'meeting', 'email', 'task', 'note'];
const TYPE_ICONS: Record<string, React.ReactNode> = {
  call: <Phone className="h-4 w-4" />,
  meeting: <Users className="h-4 w-4" />,
  email: <Mail className="h-4 w-4" />,
  task: <CheckSquare className="h-4 w-4" />,
  note: <FileText className="h-4 w-4" />,
};
const TYPE_COLORS: Record<string, string> = {
  call: 'bg-blue-100 text-blue-700',
  meeting: 'bg-violet-100 text-violet-700',
  email: 'bg-amber-100 text-amber-700',
  task: 'bg-emerald-100 text-emerald-700',
  note: 'bg-gray-100 text-gray-600',
};

const EMPTY_FORM = {
  subject: '',
  type: 'call',
  due_date: new Date().toISOString().slice(0, 16),
  lead_id: '',
  contact_id: '',
  description: '',
};

function isoToLocal(iso: string) {
  if (!iso) return '';
  return new Date(iso).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
}

function groupActivities(items: any[]) {
  const now = new Date();
  now.setHours(0, 0, 0, 0);
  const tomorrow = new Date(now);
  tomorrow.setDate(tomorrow.getDate() + 1);

  const overdue: any[] = [];
  const today: any[] = [];
  const upcoming: any[] = [];

  items.forEach(a => {
    const due = new Date(a.due_date);
    if (a.status === 'done') return;
    if (due < now) overdue.push(a);
    else if (due < tomorrow) today.push(a);
    else upcoming.push(a);
  });

  return { overdue, today, upcoming };
}

function ActivityCard({ activity, onComplete }: { activity: any; onComplete: (id: string) => void }) {
  const isDone = activity.status === 'done';

  return (
    <motion.div
      initial={{ opacity: 0, x: -8 }}
      animate={{ opacity: 1, x: 0 }}
      className={`flex items-start gap-3 p-4 bg-white border rounded-xl hover:shadow-sm transition-all ${isDone ? 'opacity-60' : ''}`}
    >
      <div className={`p-2 rounded-lg shrink-0 ${TYPE_COLORS[activity.type] || 'bg-gray-100 text-gray-600'}`}>
        {TYPE_ICONS[activity.type] || <Activity className="h-4 w-4" />}
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex items-start justify-between gap-2">
          <p className={`font-semibold text-gray-900 text-sm ${isDone ? 'line-through' : ''}`}>{activity.subject}</p>
          <div className="flex items-center gap-1.5 shrink-0">
            <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${TYPE_COLORS[activity.type] || 'bg-gray-100 text-gray-600'}`}>
              {activity.type?.charAt(0).toUpperCase() + activity.type?.slice(1)}
            </span>
          </div>
        </div>
        <div className="flex items-center gap-3 mt-1.5 flex-wrap">
          <div className="flex items-center gap-1 text-xs text-gray-400">
            <Calendar className="h-3 w-3" />
            <span>{isoToLocal(activity.due_date)}</span>
          </div>
          {activity.lead_title && (
            <div className="flex items-center gap-1 text-xs text-violet-600">
              <ChevronRight className="h-3 w-3" />
              <span>{activity.lead_title}</span>
            </div>
          )}
          {activity.contact_name && (
            <div className="flex items-center gap-1 text-xs text-blue-600">
              <Users className="h-3 w-3" />
              <span>{activity.contact_name}</span>
            </div>
          )}
        </div>
        {activity.description && (
          <p className="text-xs text-gray-400 mt-1.5 line-clamp-1">{activity.description}</p>
        )}
      </div>
      {!isDone && (
        <button
          onClick={() => onComplete(activity.id)}
          className="shrink-0 p-1.5 rounded-lg text-gray-700 hover:text-emerald-500 hover:bg-emerald-50 transition-colors"
          title="Mark as done"
        >
          <CheckCircle2 className="h-5 w-5" />
        </button>
      )}
    </motion.div>
  );
}

function SectionHeader({ title, count, color, icon }: { title: string; count: number; color: string; icon: React.ReactNode }) {
  return (
    <div className={`flex items-center gap-2 py-2 px-3 rounded-xl ${color} mb-3`}>
      {icon}
      <span className="font-semibold text-sm">{title}</span>
      <span className="ml-auto text-xs font-bold px-2 py-0.5 bg-white/50 rounded-full">{count}</span>
    </div>
  );
}

export default function ActivitiesPage() {
  const qc = useQueryClient();
  const searchParams = useSearchParams();
  const [typeFilter, setTypeFilter] = useState('');
  const [showDone, setShowDone] = useState(false);
  const [modal, setModal] = useState<'create' | null>(null);
  const [form, setForm] = useState({ ...EMPTY_FORM });

  useEffect(() => {
    if (searchParams.get('new') === '1') setModal('create');
  }, []);

  const { data, isLoading } = useQuery({
    queryKey: ['crm-activities', typeFilter, showDone],
    queryFn: () => api.get(`/crm/activities?upcoming_days=30${typeFilter ? `&type=${typeFilter}` : ''}${showDone ? '' : '&status=pending'}`).then(r => r.data),
    refetchInterval: 30000,
  });

  const { data: leads } = useQuery({
    queryKey: ['crm-leads-simple'],
    queryFn: () => api.get('/crm/leads?page_size=100').then(r => r.data),
  });

  const { data: contacts } = useQuery({
    queryKey: ['crm-contacts-simple'],
    queryFn: () => api.get('/crm/contacts?page_size=100').then(r => r.data),
  });

  const createMutation = useMutation({
    mutationFn: (payload: any) => api.post('/crm/activities', payload),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['crm-activities'] }); toast.success('Activity created!'); setModal(null); },
    onError: (e: any) => toast.error(getErrorMessage(e)),
  });

  const completeMutation = useMutation({
    mutationFn: (id: string) => api.put(`/crm/activities/${id}`, { status: 'done' }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['crm-activities'] }); toast.success('Activity marked as done!'); },
    onError: (e: any) => toast.error(getErrorMessage(e)),
  });

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!form.subject.trim()) { toast.error('Subject is required'); return; }
    if (!form.due_date) { toast.error('Due date is required'); return; }
    createMutation.mutate({
      ...form,
      lead_id: form.lead_id || null,
      contact_id: form.contact_id || null,
    });
  }

  const f = (k: string) => (e: any) => setForm(p => ({ ...p, [k]: e.target.value }));
  const items: any[] = data?.items || [];
  const { overdue, today, upcoming } = groupActivities(items);
  const total = data?.total || 0;

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Activities</h1>
          <p className="text-gray-500 text-sm mt-0.5">{total} total · {overdue.length} overdue</p>
        </div>
        <button
          onClick={() => setModal('create')}
          className="flex items-center gap-2 px-4 py-2 bg-violet-600 text-white rounded-xl text-sm font-medium hover:bg-violet-700 transition-colors shadow-sm"
        >
          <Plus className="h-4 w-4" /> Log Activity
        </button>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-3 items-center">
        <div className="relative">
          <Filter className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400 pointer-events-none" />
          <select
            className="pl-9 pr-8 py-2.5 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-violet-500 bg-white cursor-pointer appearance-none"
            value={typeFilter}
            onChange={e => setTypeFilter(e.target.value)}
          >
            <option value="">All Types</option>
            {ACTIVITY_TYPES.map(t => <option key={t} value={t}>{t.charAt(0).toUpperCase() + t.slice(1)}</option>)}
          </select>
        </div>
        <label className="flex items-center gap-2 text-sm text-gray-600 cursor-pointer select-none">
          <input
            type="checkbox"
            className="w-4 h-4 rounded accent-violet-600"
            checked={showDone}
            onChange={e => setShowDone(e.target.checked)}
          />
          Show completed
        </label>
      </div>

      {/* Activity Legend */}
      <div className="flex flex-wrap gap-2">
        {ACTIVITY_TYPES.map(type => (
          <div key={type} className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium ${TYPE_COLORS[type]}`}>
            {TYPE_ICONS[type]} {type.charAt(0).toUpperCase() + type.slice(1)}
          </div>
        ))}
      </div>

      {isLoading ? (
        <div className="space-y-3">
          {[...Array(6)].map((_, i) => <div key={i} className="h-20 bg-gray-100 rounded-xl animate-pulse" />)}
        </div>
      ) : items.length === 0 ? (
        <div className="py-16 text-center bg-white rounded-2xl border border-gray-100">
          <Activity className="h-12 w-12 text-gray-700 mx-auto mb-3" />
          <p className="text-gray-500 font-medium">No activities found</p>
          <p className="text-gray-400 text-sm mt-1">Log your first activity to stay on track</p>
          <button onClick={() => setModal('create')} className="mt-4 px-4 py-2 bg-violet-600 text-white rounded-xl text-sm font-medium hover:bg-violet-700 transition-colors">
            + Log Activity
          </button>
        </div>
      ) : (
        <div className="space-y-6">
          {/* Overdue */}
          {overdue.length > 0 && (
            <div>
              <SectionHeader
                title="Overdue"
                count={overdue.length}
                color="bg-red-50 text-red-700 border border-red-200"
                icon={<AlertCircle className="h-4 w-4" />}
              />
              <div className="space-y-2">
                {overdue.map(a => (
                  <ActivityCard key={a.id} activity={a} onComplete={id => completeMutation.mutate(id)} />
                ))}
              </div>
            </div>
          )}

          {/* Today */}
          {today.length > 0 && (
            <div>
              <SectionHeader
                title="Today"
                count={today.length}
                color="bg-amber-50 text-amber-700 border border-amber-200"
                icon={<Clock className="h-4 w-4" />}
              />
              <div className="space-y-2">
                {today.map(a => (
                  <ActivityCard key={a.id} activity={a} onComplete={id => completeMutation.mutate(id)} />
                ))}
              </div>
            </div>
          )}

          {/* Upcoming */}
          {upcoming.length > 0 && (
            <div>
              <SectionHeader
                title="Upcoming"
                count={upcoming.length}
                color="bg-blue-50 text-blue-700 border border-blue-200"
                icon={<Calendar className="h-4 w-4" />}
              />
              <div className="space-y-2">
                {upcoming.map(a => (
                  <ActivityCard key={a.id} activity={a} onComplete={id => completeMutation.mutate(id)} />
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Create Modal */}
      <Modal
        open={modal === 'create'}
        onClose={() => setModal(null)}
        title="Log Activity"
        size="lg"
        footer={
          <div className="flex justify-end gap-3">
            <button onClick={() => setModal(null)} className="px-4 py-2 text-sm font-medium text-gray-600 border border-gray-200 rounded-xl hover:bg-gray-50 transition-colors">Cancel</button>
            <button
              onClick={handleSubmit}
              disabled={createMutation.isPending}
              className="px-5 py-2 bg-violet-600 text-white rounded-xl text-sm font-medium hover:bg-violet-700 transition-colors disabled:opacity-60"
            >
              {createMutation.isPending ? 'Saving...' : 'Log Activity'}
            </button>
          </div>
        }
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <FormField label="Subject" required>
            <Input placeholder="Call with prospect, Team meeting..." value={form.subject} onChange={f('subject')} required />
          </FormField>
          <div className="grid grid-cols-2 gap-4">
            <FormField label="Activity Type">
              <Select
                value={form.type}
                onChange={f('type')}
                options={ACTIVITY_TYPES.map(t => ({ value: t, label: t.charAt(0).toUpperCase() + t.slice(1) }))}
              />
            </FormField>
            <FormField label="Due Date & Time" required>
              <Input type="datetime-local" value={form.due_date} onChange={f('due_date')} required />
            </FormField>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <FormField label="Related Lead">
              <Select
                value={form.lead_id}
                onChange={f('lead_id')}
                placeholder="Select lead (optional)"
                options={(leads?.items || []).map((l: any) => ({ value: l.id, label: l.title }))}
              />
            </FormField>
            <FormField label="Related Contact">
              <Select
                value={form.contact_id}
                onChange={f('contact_id')}
                placeholder="Select contact (optional)"
                options={(contacts?.items || []).map((c: any) => ({ value: c.id, label: c.full_name }))}
              />
            </FormField>
          </div>
          <FormField label="Description">
            <Textarea placeholder="Activity notes and details..." value={form.description} onChange={f('description')} />
          </FormField>
        </form>
      </Modal>
    </div>
  );
}

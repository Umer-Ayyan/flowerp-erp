'use client';

import { useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { PageHeader } from '@/components/ui/PageHeader';
import { Button } from '@/components/ui/Button';
import { CalendarCheck } from 'lucide-react';
import toast from 'react-hot-toast';

const ATT_STATUSES = ['present', 'absent', 'late', 'leave'];
const statusColor: Record<string, string> = {
  present: 'bg-green-600 text-white',
  absent: 'bg-red-600 text-white',
  late: 'bg-yellow-600 text-[#101828]',
  leave: 'bg-gray-600 text-[#101828]',
};

export default function AttendancePage() {
  const [students, setStudents] = useState<any[]>([]);
  const [selectedClass, setSelectedClass] = useState('');
  const [selectedDate, setSelectedDate] = useState(new Date().toISOString().split('T')[0]);
  const [attendance, setAttendance] = useState<Record<string, string>>({});
  const [classes, setClasses] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    api.get('/school/students').then(r => {
      const list = r.data || [];
      setStudents(list);
      const uniqueClasses = [...new Set<string>(list.map((s: any) => s.class_name).filter(Boolean))];
      setClasses(uniqueClasses);
    });
  }, []);

  const filteredStudents = selectedClass
    ? students.filter((s: any) => s.class_name === selectedClass && s.status === 'active')
    : students.filter((s: any) => s.status === 'active');

  useEffect(() => {
    if (selectedDate) {
      api.get(`/school/attendance?att_date=${selectedDate}${selectedClass ? `&class_name=${selectedClass}` : ''}`).then(r => {
        const map: Record<string, string> = {};
        (r.data || []).forEach((a: any) => { map[a.student_id] = a.status; });
        setAttendance(map);
      });
    }
  }, [selectedDate, selectedClass]);

  const markAll = (status: string) => {
    const map: Record<string, string> = {};
    filteredStudents.forEach((s: any) => { map[s.id] = status; });
    setAttendance(map);
  };

  const toggleStudent = (id: string) => {
    const current = attendance[id] || 'present';
    const idx = ATT_STATUSES.indexOf(current);
    const next = ATT_STATUSES[(idx + 1) % ATT_STATUSES.length];
    setAttendance(a => ({ ...a, [id]: next }));
  };

  const handleSave = async () => {
    if (!selectedDate) return toast.error('Select a date');
    if (filteredStudents.length === 0) return toast.error('No students to mark');
    setSaving(true);
    try {
      const records = filteredStudents.map((s: any) => ({
        student_id: s.id,
        status: attendance[s.id] || 'present',
      }));
      await api.post('/school/attendance', { date: selectedDate, records });
      toast.success('Attendance saved');
    } catch {
      toast.error('Failed to save attendance');
    } finally {
      setSaving(false);
    }
  };

  const presentCount = filteredStudents.filter(s => (attendance[s.id] || 'present') === 'present').length;

  return (
    <div className="p-6 space-y-6">
      <PageHeader
        title="Student Attendance"
        actions={
          <Button onClick={handleSave} disabled={saving}>
            <CalendarCheck size={15} className="mr-1" />
            {saving ? 'Saving...' : 'Save Attendance'}
          </Button>
        }
      />

      {/* Filters */}
      <div className="flex gap-4 items-end">
        <div>
          <label className="block text-sm text-gray-400 mb-1">Date</label>
          <input
            type="date"
            value={selectedDate}
            onChange={e => setSelectedDate(e.target.value)}
            className="px-3 py-2 bg-white border border-gray-200 rounded-lg text-[#101828] text-sm focus:outline-none focus:border-blue-500"
          />
        </div>
        <div>
          <label className="block text-sm text-gray-400 mb-1">Class</label>
          <select
            value={selectedClass}
            onChange={e => setSelectedClass(e.target.value)}
            className="px-3 py-2 bg-white border border-gray-200 rounded-lg text-[#101828] text-sm focus:outline-none focus:border-blue-500"
          >
            <option value="">All Classes</option>
            {classes.map(c => <option key={c} value={c}>{c}</option>)}
          </select>
        </div>
        <div className="flex gap-2">
          <Button variant="ghost" onClick={() => markAll('present')}>All Present</Button>
          <Button variant="ghost" onClick={() => markAll('absent')}>All Absent</Button>
        </div>
        {filteredStudents.length > 0 && (
          <div className="text-sm text-gray-400 ml-auto">
            {presentCount}/{filteredStudents.length} present
          </div>
        )}
      </div>

      {/* Student Grid */}
      {filteredStudents.length === 0 ? (
        <div className="bg-white border border-gray-200 rounded-xl p-12 text-center text-gray-500">
          {students.length === 0 ? 'No students added yet' : 'No students in this class'}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
          {filteredStudents.map((s: any) => {
            const status = attendance[s.id] || 'present';
            return (
              <div
                key={s.id}
                onClick={() => toggleStudent(s.id)}
                className="bg-white border border-gray-200 rounded-xl p-4 cursor-pointer hover:border-gray-200 transition-colors"
              >
                <div className="flex items-start justify-between">
                  <div>
                    <div className="text-[#101828] font-medium text-sm">{s.name}</div>
                    <div className="text-gray-500 text-xs mt-0.5">{s.student_number}</div>
                    {s.section && <div className="text-gray-500 text-xs">{s.class_name} — {s.section}</div>}
                  </div>
                  <span className={`px-2 py-1 rounded-lg text-xs font-medium capitalize ${statusColor[status]}`}>
                    {status}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}
      {filteredStudents.length > 0 && (
        <p className="text-xs text-gray-500">Click a student card to cycle through: present → absent → late → leave</p>
      )}
    </div>
  );
}

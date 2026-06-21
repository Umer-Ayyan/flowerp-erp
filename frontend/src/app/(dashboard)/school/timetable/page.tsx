'use client';

import { useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { PageHeader } from '@/components/ui/PageHeader';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { Pencil } from 'lucide-react';
import toast from 'react-hot-toast';

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'];
const PERIODS = [1, 2, 3, 4, 5, 6, 7, 8];

interface Period {
  id?: string;
  class_id: string;
  day: string;
  period_number: number;
  start_time?: string;
  end_time?: string;
  subject_id?: string;
  teacher_id?: string;
  subject_name?: string;
  teacher_name?: string;
}

export default function TimetablePage() {
  const [classes, setClasses] = useState<any[]>([]);
  const [teachers, setTeachers] = useState<any[]>([]);
  const [subjects, setSubjects] = useState<any[]>([]);
  const [selectedClassId, setSelectedClassId] = useState('');
  const [timetable, setTimetable] = useState<Period[]>([]);
  const [editModal, setEditModal] = useState(false);
  const [editCell, setEditCell] = useState<{ day: string; period: number } | null>(null);
  const [cellForm, setCellForm] = useState({ subject_id: '', teacher_id: '', start_time: '', end_time: '' });

  useEffect(() => {
    api.get('/school/classes').then(r => setClasses(r.data || []));
    api.get('/school/teachers').then(r => setTeachers(r.data || []));
  }, []);

  useEffect(() => {
    if (!selectedClassId) { setTimetable([]); return; }
    api.get(`/school/timetable?class_id=${selectedClassId}`).then(r => setTimetable(r.data || []));
    api.get(`/school/subjects?class_id=${selectedClassId}`).then(r => setSubjects(r.data || []));
  }, [selectedClassId]);

  const getCell = (day: string, period: number): Period | undefined =>
    timetable.find(p => p.day === day && p.period_number === period);

  const openEdit = (day: string, period: number) => {
    const cell = getCell(day, period);
    setEditCell({ day, period });
    setCellForm({
      subject_id: cell?.subject_id || '',
      teacher_id: cell?.teacher_id || '',
      start_time: cell?.start_time || '',
      end_time: cell?.end_time || '',
    });
    setEditModal(true);
  };

  const handleSaveCell = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editCell || !selectedClassId) return;
    try {
      await api.post('/school/timetable', {
        class_id: selectedClassId,
        day: editCell.day,
        period_number: editCell.period,
        subject_id: cellForm.subject_id || null,
        teacher_id: cellForm.teacher_id || null,
        start_time: cellForm.start_time || null,
        end_time: cellForm.end_time || null,
      });
      toast.success('Period saved');
      setEditModal(false);
      const r = await api.get(`/school/timetable?class_id=${selectedClassId}`);
      setTimetable(r.data || []);
    } catch {
      toast.error('Failed to save');
    }
  };

  const set = (k: string, v: string) => setCellForm(f => ({ ...f, [k]: v }));

  return (
    <div className="p-6 space-y-6">
      <PageHeader title="Timetable" />

      <div className="flex items-center gap-3">
        <label className="text-sm text-gray-400">Select Class:</label>
        <select value={selectedClassId} onChange={e => setSelectedClassId(e.target.value)}
          className="px-3 py-2 bg-gray-800 border border-white/10 rounded-lg text-white text-sm focus:outline-none">
          <option value="">Choose a class...</option>
          {classes.map((c: any) => (
            <option key={c.id} value={c.id}>{c.name} {c.section || ''}</option>
          ))}
        </select>
      </div>

      {selectedClassId && (
        <div className="overflow-x-auto">
          <table className="w-full text-sm border-collapse">
            <thead>
              <tr className="text-gray-400 text-xs uppercase">
                <th className="px-3 py-3 text-left bg-gray-900/80 border border-white/10 w-20">Period</th>
                {DAYS.map(d => (
                  <th key={d} className="px-3 py-3 text-center bg-gray-900/80 border border-white/10">{d}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {PERIODS.map(period => (
                <tr key={period}>
                  <td className="px-3 py-3 text-center text-gray-400 font-medium bg-gray-900/50 border border-white/10">
                    P{period}
                  </td>
                  {DAYS.map(day => {
                    const cell = getCell(day, period);
                    return (
                      <td key={day} className="px-2 py-2 border border-white/10 bg-gray-900/30 min-w-[140px]">
                        <div className="flex items-start justify-between gap-1">
                          <div className="flex-1 min-h-[48px]">
                            {cell?.subject_name ? (
                              <>
                                <div className="text-white text-xs font-medium">{cell.subject_name}</div>
                                <div className="text-gray-400 text-xs">{cell.teacher_name || '—'}</div>
                                {cell.start_time && (
                                  <div className="text-gray-500 text-xs">{cell.start_time}–{cell.end_time}</div>
                                )}
                              </>
                            ) : (
                              <div className="text-gray-600 text-xs italic">Free</div>
                            )}
                          </div>
                          <button onClick={() => openEdit(day, period)}
                            className="p-1 rounded hover:bg-white/10 text-gray-500 hover:text-white flex-shrink-0">
                            <Pencil size={11} />
                          </button>
                        </div>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {!selectedClassId && (
        <div className="text-center py-16 text-gray-500">Select a class to view or edit its timetable</div>
      )}

      <Modal open={editModal} onClose={() => setEditModal(false)}
        title={`Edit ${editCell?.day} — Period ${editCell?.period}`}>
        <form onSubmit={handleSaveCell} className="space-y-4">
          <div>
            <label className="block text-sm text-gray-400 mb-1">Subject</label>
            <select value={cellForm.subject_id} onChange={e => set('subject_id', e.target.value)}
              className="w-full px-3 py-2 bg-gray-800 border border-white/10 rounded-lg text-white text-sm focus:outline-none focus:border-blue-500">
              <option value="">— Free Period —</option>
              {subjects.map((s: any) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-sm text-gray-400 mb-1">Teacher</label>
            <select value={cellForm.teacher_id} onChange={e => set('teacher_id', e.target.value)}
              className="w-full px-3 py-2 bg-gray-800 border border-white/10 rounded-lg text-white text-sm focus:outline-none focus:border-blue-500">
              <option value="">— None —</option>
              {teachers.map((t: any) => <option key={t.id} value={t.id}>{t.name}</option>)}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm text-gray-400 mb-1">Start Time</label>
              <input type="time" value={cellForm.start_time} onChange={e => set('start_time', e.target.value)}
                className="w-full px-3 py-2 bg-gray-800 border border-white/10 rounded-lg text-white text-sm focus:outline-none focus:border-blue-500" />
            </div>
            <div>
              <label className="block text-sm text-gray-400 mb-1">End Time</label>
              <input type="time" value={cellForm.end_time} onChange={e => set('end_time', e.target.value)}
                className="w-full px-3 py-2 bg-gray-800 border border-white/10 rounded-lg text-white text-sm focus:outline-none focus:border-blue-500" />
            </div>
          </div>
          <div className="flex justify-end gap-3 pt-2">
            <Button type="button" variant="ghost" onClick={() => setEditModal(false)}>Cancel</Button>
            <Button type="submit">Save Period</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

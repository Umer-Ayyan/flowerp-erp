'use client';

import { useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { PageHeader } from '@/components/ui/PageHeader';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { Plus, ClipboardList, Printer } from 'lucide-react';
import toast from 'react-hot-toast';

const statusColor: Record<string, string> = {
  upcoming: 'bg-blue-500/20 text-blue-300',
  ongoing: 'bg-yellow-500/20 text-yellow-300',
  completed: 'bg-green-500/20 text-green-300',
};

function calcGrade(marks: number, total: number = 100): string {
  const pct = (marks / total) * 100;
  if (pct >= 90) return 'A+';
  if (pct >= 80) return 'A';
  if (pct >= 70) return 'B';
  if (pct >= 60) return 'C';
  if (pct >= 50) return 'D';
  return 'F';
}

const gradeColor: Record<string, string> = {
  'A+': 'text-green-300', A: 'text-green-400', B: 'text-blue-400',
  C: 'text-yellow-400', D: 'text-orange-400', F: 'text-red-400',
};

export default function ExamsPage() {
  const [exams, setExams] = useState<any[]>([]);
  const [classes, setClasses] = useState<any[]>([]);
  const [showNewExam, setShowNewExam] = useState(false);
  const [examForm, setExamForm] = useState({ name: '', class_id: '', start_date: '', end_date: '', status: 'upcoming' });

  // Results entry
  const [selectedExam, setSelectedExam] = useState<any | null>(null);
  const [resultsModal, setResultsModal] = useState(false);
  const [students, setStudents] = useState<any[]>([]);
  const [subjects, setSubjects] = useState<any[]>([]);
  const [results, setResults] = useState<any[]>([]);
  const [marksInput, setMarksInput] = useState<Record<string, Record<string, string>>>({});
  const [loading, setLoading] = useState(false);

  // Result card
  const [resultCardStudent, setResultCardStudent] = useState<any | null>(null);

  const fetchExams = () => api.get('/school/exams').then(r => setExams(r.data || []));

  useEffect(() => {
    fetchExams();
    api.get('/school/classes').then(r => setClasses(r.data || []));
  }, []);

  const handleCreateExam = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      await api.post('/school/exams', examForm);
      toast.success('Exam created');
      setShowNewExam(false);
      setExamForm({ name: '', class_id: '', start_date: '', end_date: '', status: 'upcoming' });
      fetchExams();
    } catch {
      toast.error('Failed to create exam');
    } finally {
      setLoading(false);
    }
  };

  const openResults = async (exam: any) => {
    setSelectedExam(exam);
    const [studRes, subjRes, resRes] = await Promise.all([
      api.get(`/school/students${exam.class_id ? `?class_id=${exam.class_id}` : ''}`),
      api.get(`/school/subjects${exam.class_id ? `?class_id=${exam.class_id}` : ''}`),
      api.get(`/school/exams/${exam.id}/results`),
    ]);
    const studs = studRes.data || [];
    const subjs = subjRes.data || [];
    const existingResults: any[] = resRes.data || [];

    setStudents(studs);
    setSubjects(subjs);
    setResults(existingResults);

    // Initialize marks input from existing results
    const initMarks: Record<string, Record<string, string>> = {};
    for (const s of studs) {
      initMarks[s.id] = {};
      for (const subj of subjs) {
        const er = existingResults.find((r: any) => r.student_id === s.id && r.subject_id === subj.id);
        initMarks[s.id][subj.id] = er ? String(er.marks_obtained) : '';
      }
    }
    setMarksInput(initMarks);
    setResultsModal(true);
  };

  const saveResults = async () => {
    if (!selectedExam) return;
    setLoading(true);
    try {
      const payload = [];
      for (const [student_id, subjectMarks] of Object.entries(marksInput)) {
        for (const [subject_id, marks] of Object.entries(subjectMarks)) {
          if (marks !== '') {
            payload.push({ student_id, subject_id, marks_obtained: parseFloat(marks) || 0 });
          }
        }
      }
      await api.post(`/school/exams/${selectedExam.id}/results`, { results: payload });
      toast.success(`Saved ${payload.length} results`);
      setResultsModal(false);
    } catch {
      toast.error('Failed to save results');
    } finally {
      setLoading(false);
    }
  };

  const printResultCard = (studentId: string, studentName: string) => {
    const studsMarks = marksInput[studentId] || {};
    const rows = subjects.map(subj => {
      const marks = parseFloat(studsMarks[subj.id] || '0') || 0;
      const grade = calcGrade(marks, subj.marks_total);
      return { subject: subj.name, marks, total: subj.marks_total, grade };
    });
    const totalMarks = rows.reduce((a, r) => a + r.marks, 0);
    const totalMax = rows.reduce((a, r) => a + r.total, 0);
    const overallGrade = calcGrade(totalMarks, totalMax);

    const win = window.open('', '_blank');
    if (!win) return;
    win.document.write(`
      <html><head><title>Result Card</title>
      <style>
        body { font-family: Arial, sans-serif; max-width: 600px; margin: 40px auto; }
        h1 { text-align: center; font-size: 20px; }
        .sub { text-align: center; color: #555; margin-bottom: 20px; }
        table { width: 100%; border-collapse: collapse; margin-top: 20px; }
        th, td { border: 1px solid #ccc; padding: 8px 12px; text-align: left; }
        th { background: #f0f0f0; }
        .total { font-weight: bold; background: #f9f9f9; }
        .grade-cell { text-align: center; font-weight: bold; }
        @media print { button { display: none; } }
      </style></head>
      <body>
        <h1>Result Card</h1>
        <div class="sub"><strong>${studentName}</strong> &nbsp;|&nbsp; ${selectedExam?.name}</div>
        <table>
          <thead><tr><th>Subject</th><th>Marks Obtained</th><th>Total Marks</th><th>Grade</th></tr></thead>
          <tbody>
            ${rows.map(r => `<tr><td>${r.subject}</td><td>${r.marks}</td><td>${r.total}</td><td class="grade-cell">${r.grade}</td></tr>`).join('')}
            <tr class="total"><td>Total</td><td>${totalMarks}</td><td>${totalMax}</td><td class="grade-cell">${overallGrade}</td></tr>
          </tbody>
        </table>
        <br/><button onclick="window.print()">Print</button>
      </body></html>
    `);
    win.document.close();
  };

  const setEf = (k: string, v: string) => setExamForm(f => ({ ...f, [k]: v }));

  return (
    <div className="p-6 space-y-6">
      <PageHeader
        title="Exams & Results"
        actions={
          <Button onClick={() => setShowNewExam(true)}>
            <Plus size={15} className="mr-1" /> New Exam
          </Button>
        }
      />

      <div className="bg-white border border-gray-200 rounded-xl overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-gray-200 text-gray-400 text-xs uppercase">
              <th className="px-4 py-3 text-left">Exam Name</th>
              <th className="px-4 py-3 text-left">Class</th>
              <th className="px-4 py-3 text-left">Start Date</th>
              <th className="px-4 py-3 text-left">End Date</th>
              <th className="px-4 py-3 text-left">Status</th>
              <th className="px-4 py-3 text-left">Actions</th>
            </tr>
          </thead>
          <tbody>
            {exams.length === 0 ? (
              <tr><td colSpan={6} className="px-4 py-8 text-center text-gray-500">No exams yet</td></tr>
            ) : exams.map((exam: any) => {
              const cls = classes.find(c => c.id === exam.class_id);
              return (
                <tr key={exam.id} className="border-b border-gray-200 hover:bg-gray-50">
                  <td className="px-4 py-3 text-[#101828] font-medium">{exam.name}</td>
                  <td className="px-4 py-3 text-gray-700">{cls ? `${cls.name} ${cls.section || ''}` : '—'}</td>
                  <td className="px-4 py-3 text-gray-400">{exam.start_date || '—'}</td>
                  <td className="px-4 py-3 text-gray-400">{exam.end_date || '—'}</td>
                  <td className="px-4 py-3">
                    <span className={`px-2 py-1 rounded-full text-xs font-medium ${statusColor[exam.status] || 'bg-gray-100 text-gray-300'}`}>
                      {exam.status}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <button onClick={() => openResults(exam)}
                      className="flex items-center gap-1 px-3 py-1 rounded-lg bg-blue-600/20 text-blue-400 hover:bg-blue-600/40 text-xs font-medium">
                      <ClipboardList size={12} /> Enter Results
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* New Exam Modal */}
      <Modal open={showNewExam} onClose={() => setShowNewExam(false)} title="New Exam">
        <form onSubmit={handleCreateExam} className="space-y-4">
          <div>
            <label className="block text-sm text-gray-400 mb-1">Exam Name *</label>
            <input required value={examForm.name} onChange={e => setEf('name', e.target.value)}
              placeholder="e.g. Annual Exam 2025"
              className="w-full px-3 py-2 bg-white border border-gray-200 rounded-lg text-[#101828] text-sm focus:outline-none focus:border-blue-500" />
          </div>
          <div>
            <label className="block text-sm text-gray-400 mb-1">Class</label>
            <select value={examForm.class_id} onChange={e => setEf('class_id', e.target.value)}
              className="w-full px-3 py-2 bg-white border border-gray-200 rounded-lg text-[#101828] text-sm focus:outline-none focus:border-blue-500">
              <option value="">All Classes</option>
              {classes.map((c: any) => <option key={c.id} value={c.id}>{c.name} {c.section || ''}</option>)}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm text-gray-400 mb-1">Start Date</label>
              <input type="date" value={examForm.start_date} onChange={e => setEf('start_date', e.target.value)}
                className="w-full px-3 py-2 bg-white border border-gray-200 rounded-lg text-[#101828] text-sm focus:outline-none focus:border-blue-500" />
            </div>
            <div>
              <label className="block text-sm text-gray-400 mb-1">End Date</label>
              <input type="date" value={examForm.end_date} onChange={e => setEf('end_date', e.target.value)}
                className="w-full px-3 py-2 bg-white border border-gray-200 rounded-lg text-[#101828] text-sm focus:outline-none focus:border-blue-500" />
            </div>
          </div>
          <div>
            <label className="block text-sm text-gray-400 mb-1">Status</label>
            <select value={examForm.status} onChange={e => setEf('status', e.target.value)}
              className="w-full px-3 py-2 bg-white border border-gray-200 rounded-lg text-[#101828] text-sm focus:outline-none focus:border-blue-500">
              <option value="upcoming">Upcoming</option>
              <option value="ongoing">Ongoing</option>
              <option value="completed">Completed</option>
            </select>
          </div>
          <div className="flex justify-end gap-3 pt-2">
            <Button type="button" variant="ghost" onClick={() => setShowNewExam(false)}>Cancel</Button>
            <Button type="submit" disabled={loading}>{loading ? 'Creating...' : 'Create Exam'}</Button>
          </div>
        </form>
      </Modal>

      {/* Results Entry Modal */}
      <Modal open={resultsModal} onClose={() => setResultsModal(false)}
        title={`Enter Results — ${selectedExam?.name}`}>
        <div className="space-y-4">
          {students.length === 0 ? (
            <p className="text-gray-400 text-sm text-center py-4">No students found for this class</p>
          ) : subjects.length === 0 ? (
            <p className="text-gray-400 text-sm text-center py-4">No subjects found. Add subjects first.</p>
          ) : (
            <div className="overflow-x-auto max-h-[60vh] overflow-y-auto">
              <table className="w-full text-xs border-collapse">
                <thead className="sticky top-0">
                  <tr className="text-gray-400 text-xs uppercase bg-white">
                    <th className="px-3 py-2 text-left border border-gray-200 min-w-[150px]">Student</th>
                    {subjects.map((s: any) => (
                      <th key={s.id} className="px-3 py-2 text-center border border-gray-200 min-w-[80px]">
                        {s.name}<br /><span className="text-gray-500 normal-case font-normal">/{s.marks_total}</span>
                      </th>
                    ))}
                    <th className="px-3 py-2 text-center border border-gray-200">Result Card</th>
                  </tr>
                </thead>
                <tbody>
                  {students.map((student: any) => {
                    const sMarks = marksInput[student.id] || {};
                    const totalObtained = subjects.reduce((a, subj) => a + (parseFloat(sMarks[subj.id] || '0') || 0), 0);
                    const totalMax = subjects.reduce((a, subj) => a + subj.marks_total, 0);
                    const overallGrade = totalMax > 0 ? calcGrade(totalObtained, totalMax) : '—';
                    return (
                      <tr key={student.id} className="border-b border-gray-200 hover:bg-gray-50">
                        <td className="px-3 py-2 text-[#101828] border border-gray-200">
                          {student.name}
                          {student.roll_number && <span className="text-gray-500 ml-1">#{student.roll_number}</span>}
                        </td>
                        {subjects.map((subj: any) => {
                          const marks = sMarks[subj.id] || '';
                          const grade = marks !== '' ? calcGrade(parseFloat(marks) || 0, subj.marks_total) : '';
                          return (
                            <td key={subj.id} className="px-2 py-1 border border-gray-200 text-center">
                              <input
                                type="number" min="0" max={subj.marks_total}
                                value={marks}
                                onChange={e => {
                                  setMarksInput(prev => ({
                                    ...prev,
                                    [student.id]: { ...(prev[student.id] || {}), [subj.id]: e.target.value },
                                  }));
                                }}
                                className="w-16 px-1 py-1 bg-white border border-gray-200 rounded text-[#101828] text-center text-xs focus:outline-none focus:border-blue-500"
                              />
                              {grade && (
                                <div className={`text-xs font-medium mt-0.5 ${gradeColor[grade] || ''}`}>{grade}</div>
                              )}
                            </td>
                          );
                        })}
                        <td className="px-3 py-2 border border-gray-200 text-center">
                          <button onClick={() => printResultCard(student.id, student.name)}
                            className="p-1 rounded hover:bg-gray-100 text-gray-400 hover:text-[#101828]">
                            <Printer size={13} />
                          </button>
                          {totalMax > 0 && (
                            <div className={`text-xs font-bold ${gradeColor[overallGrade] || ''}`}>{overallGrade}</div>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
          <div className="flex justify-end gap-3 pt-2">
            <Button type="button" variant="ghost" onClick={() => setResultsModal(false)}>Cancel</Button>
            <Button onClick={saveResults} disabled={loading}>{loading ? 'Saving...' : 'Save Results'}</Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}

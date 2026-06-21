'use client';

import { useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { PageHeader } from '@/components/ui/PageHeader';
import { Button } from '@/components/ui/Button';
import Link from 'next/link';
import { Users, Stethoscope, BedDouble, FlaskConical } from 'lucide-react';

export default function HospitalDashboard() {
  const [summary, setSummary] = useState<any>(null);
  const [recentOpd, setRecentOpd] = useState<any[]>([]);

  useEffect(() => {
    api.get('/hospital/summary').then(r => setSummary(r.data));
    api.get('/hospital/opd').then(r => setRecentOpd((r.data || []).slice(0, 8)));
  }, []);

  const stats = [
    { label: 'Total Patients', value: summary?.total_patients ?? '—', icon: Users, color: 'text-blue-400', bg: 'bg-blue-900/30', href: '/hospital/patients' },
    { label: 'OPD Today', value: summary?.opd_today ?? '—', icon: Stethoscope, color: 'text-green-400', bg: 'bg-green-900/30', href: '/hospital/opd' },
    { label: 'IPD Admitted', value: summary?.ipd_admitted ?? '—', icon: BedDouble, color: 'text-yellow-400', bg: 'bg-yellow-900/30', href: '/hospital/ipd' },
    { label: 'Lab Pending', value: summary?.lab_pending ?? '—', icon: FlaskConical, color: 'text-purple-400', bg: 'bg-purple-900/30', href: '/hospital/lab' },
  ];

  const statusColor: Record<string, string> = {
    waiting: 'bg-yellow-500/20 text-yellow-300',
    in_progress: 'bg-blue-500/20 text-blue-300',
    completed: 'bg-green-500/20 text-green-300',
  };

  return (
    <div className="p-6 space-y-6">
      <PageHeader
        title="Hospital Management"
        actions={
          <div className="flex gap-2">
            <Link href="/hospital/patients"><Button variant="secondary">New Patient</Button></Link>
            <Link href="/hospital/opd"><Button variant="secondary">New OPD Visit</Button></Link>
            <Link href="/hospital/ipd"><Button>New Admission</Button></Link>
          </div>
        }
      />

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {stats.map(s => (
          <Link key={s.label} href={s.href}>
            <div className={`${s.bg} border border-white/10 rounded-xl p-5 hover:border-white/20 transition-colors cursor-pointer`}>
              <div className="flex items-center justify-between mb-3">
                <s.icon className={s.color} size={22} />
              </div>
              <div className="text-3xl font-bold text-white">{s.value}</div>
              <div className="text-sm text-gray-400 mt-1">{s.label}</div>
            </div>
          </Link>
        ))}
      </div>

      {/* Recent OPD */}
      <div className="bg-gray-900/50 border border-white/10 rounded-xl">
        <div className="p-5 border-b border-white/10 flex justify-between items-center">
          <h3 className="font-semibold text-white">Recent OPD Visits</h3>
          <Link href="/hospital/opd" className="text-sm text-blue-400 hover:underline">View all</Link>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-white/10 text-gray-400 text-xs uppercase">
                <th className="px-4 py-3 text-left">Visit #</th>
                <th className="px-4 py-3 text-left">Patient</th>
                <th className="px-4 py-3 text-left">Complaint</th>
                <th className="px-4 py-3 text-left">Doctor</th>
                <th className="px-4 py-3 text-left">Status</th>
              </tr>
            </thead>
            <tbody>
              {recentOpd.length === 0 ? (
                <tr><td colSpan={5} className="px-4 py-8 text-center text-gray-500">No OPD visits yet</td></tr>
              ) : (
                recentOpd.map((v: any) => (
                  <tr key={v.id} className="border-b border-white/5 hover:bg-white/5">
                    <td className="px-4 py-3 text-gray-300 font-mono">{v.visit_number}</td>
                    <td className="px-4 py-3 text-white">{v.patient_name}</td>
                    <td className="px-4 py-3 text-gray-400">{v.chief_complaint || '—'}</td>
                    <td className="px-4 py-3 text-gray-400">{v.doctor_id || '—'}</td>
                    <td className="px-4 py-3">
                      <span className={`px-2 py-1 rounded-full text-xs font-medium ${statusColor[v.status] || 'bg-gray-700 text-gray-300'}`}>
                        {v.status?.replace('_', ' ')}
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

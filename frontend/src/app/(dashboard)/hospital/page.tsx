'use client';

import { useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { PageHeader } from '@/components/ui/PageHeader';
import { Button } from '@/components/ui/Button';
import Link from 'next/link';
import { Users, Stethoscope, BedDouble, FlaskConical, Calendar, DollarSign, Scissors, AlertTriangle } from 'lucide-react';

export default function HospitalDashboard() {
  const [summary, setSummary] = useState<any>(null);
  const [recentAppts, setRecentAppts] = useState<any[]>([]);
  const [wards, setWards] = useState<any[]>([]);
  const [lowStock, setLowStock] = useState<any[]>([]);

  useEffect(() => {
    api.get('/hospital/summary').then(r => setSummary(r.data));
    api.get('/hospital/appointments/today').then(r => setRecentAppts((r.data || []).slice(0, 8)));
    api.get('/hospital/wards').then(r => setWards(r.data || []));
    api.get('/hospital/pharmacy/low-stock').then(r => setLowStock((r.data || []).slice(0, 5)));
  }, []);

  const stats = [
    { label: 'Patients Today', value: summary?.opd_today ?? '—', icon: Users, color: 'text-blue-400', bg: 'bg-blue-900/30', href: '/hospital/patients' },
    { label: 'Beds Available', value: summary ? `${summary.beds_available}/${summary.beds_total}` : '—', icon: BedDouble, color: 'text-green-400', bg: 'bg-green-900/30', href: '/hospital/wards' },
    { label: 'Revenue Today', value: summary ? `PKR ${(summary.revenue_today || 0).toLocaleString()}` : '—', icon: DollarSign, color: 'text-yellow-400', bg: 'bg-yellow-900/30', href: '/hospital/billing' },
    { label: 'Appointments Today', value: summary?.appointments_today ?? '—', icon: Calendar, color: 'text-purple-400', bg: 'bg-purple-900/30', href: '/hospital/appointments' },
    { label: 'Lab Pending', value: summary?.lab_pending ?? '—', icon: FlaskConical, color: 'text-pink-400', bg: 'bg-pink-900/30', href: '/hospital/lab' },
    { label: 'OT Scheduled', value: summary?.ot_scheduled ?? '—', icon: Scissors, color: 'text-orange-400', bg: 'bg-orange-900/30', href: '/hospital/ot' },
  ];

  const apptStatusColor: Record<string, string> = {
    scheduled: 'bg-blue-500/20 text-blue-300',
    confirmed: 'bg-green-500/20 text-green-300',
    completed: 'bg-gray-600/40 text-gray-700',
    cancelled: 'bg-red-500/20 text-red-300',
    no_show: 'bg-orange-500/20 text-orange-300',
  };

  return (
    <div className="p-6 space-y-6">
      <PageHeader
        title="Hospital Management"
        actions={
          <div className="flex gap-2">
            <Link href="/hospital/patients"><Button variant="secondary">New Patient</Button></Link>
            <Link href="/hospital/appointments"><Button variant="secondary">New Appointment</Button></Link>
            <Link href="/hospital/billing"><Button>New Bill</Button></Link>
          </div>
        }
      />

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
        {stats.map(s => (
          <Link key={s.label} href={s.href}>
            <div className={`${s.bg} border border-gray-200 rounded-xl p-4 hover:border-gray-200 transition-colors cursor-pointer`}>
              <div className="flex items-center gap-2 mb-2">
                <s.icon className={s.color} size={18} />
              </div>
              <div className="text-2xl font-bold text-[#101828]">{s.value}</div>
              <div className="text-xs text-gray-400 mt-1">{s.label}</div>
            </div>
          </Link>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Today's Appointments */}
        <div className="lg:col-span-2 bg-white border border-gray-200 rounded-xl">
          <div className="p-5 border-b border-gray-200 flex justify-between items-center">
            <h3 className="font-semibold text-[#101828]">Today&apos;s Appointments</h3>
            <Link href="/hospital/appointments" className="text-sm text-blue-400 hover:underline">View all</Link>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-gray-200 text-gray-400 text-xs uppercase">
                  <th className="px-4 py-3 text-left">Patient</th>
                  <th className="px-4 py-3 text-left">Doctor</th>
                  <th className="px-4 py-3 text-left">Time</th>
                  <th className="px-4 py-3 text-left">Status</th>
                </tr>
              </thead>
              <tbody>
                {recentAppts.length === 0 ? (
                  <tr><td colSpan={4} className="px-4 py-8 text-center text-gray-500">No appointments today</td></tr>
                ) : recentAppts.map((a: any) => (
                  <tr key={a.id} className="border-b border-gray-200 hover:bg-gray-50">
                    <td className="px-4 py-3 text-[#101828]">{a.patient_name}</td>
                    <td className="px-4 py-3 text-blue-300">{a.doctor_name}</td>
                    <td className="px-4 py-3 text-gray-400">{a.appointment_time || '—'}</td>
                    <td className="px-4 py-3">
                      <span className={`px-2 py-1 rounded-full text-xs font-medium ${apptStatusColor[a.status] || 'bg-gray-100 text-gray-300'}`}>
                        {a.status?.replace('_', ' ')}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Right Column */}
        <div className="space-y-4">
          {/* Bed Occupancy */}
          <div className="bg-white border border-gray-200 rounded-xl p-4">
            <div className="flex justify-between items-center mb-3">
              <h3 className="font-semibold text-[#101828] text-sm">Bed Occupancy by Ward</h3>
              <Link href="/hospital/wards" className="text-xs text-blue-400 hover:underline">Manage</Link>
            </div>
            {wards.length === 0 ? (
              <p className="text-gray-500 text-xs">No wards configured</p>
            ) : wards.map((w: any) => (
              <div key={w.id} className="mb-3">
                <div className="flex justify-between text-xs mb-1">
                  <span className="text-gray-300">{w.name}</span>
                  <span className="text-gray-400">{w.occupied_beds}/{w.total_beds}</span>
                </div>
                <div className="bg-white rounded-full h-1.5">
                  <div className="bg-blue-500 h-1.5 rounded-full" style={{ width: w.total_beds > 0 ? `${(w.occupied_beds / w.total_beds) * 100}%` : '0%' }} />
                </div>
              </div>
            ))}
          </div>

          {/* Low Stock Alert */}
          {lowStock.length > 0 && (
            <div className="bg-orange-900/20 border border-orange-500/30 rounded-xl p-4">
              <div className="flex items-center gap-2 mb-3">
                <AlertTriangle size={16} className="text-orange-400" />
                <h3 className="font-semibold text-orange-300 text-sm">Low Stock Alert</h3>
              </div>
              {lowStock.map((m: any) => (
                <div key={m.id} className="flex justify-between text-xs mb-1">
                  <span className="text-gray-700">{m.medicine_name}</span>
                  <span className="text-orange-400">{m.stock_qty} {m.unit}</span>
                </div>
              ))}
              <Link href="/hospital/pharmacy" className="text-xs text-orange-400 hover:underline mt-2 inline-block">View Pharmacy →</Link>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

'use client';

import { useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { PageHeader } from '@/components/ui/PageHeader';
import Link from 'next/link';
import { Users, DollarSign, CalendarCheck } from 'lucide-react';

export default function SchoolDashboard() {
  const [summary, setSummary] = useState<any>(null);

  useEffect(() => {
    api.get('/school/summary').then(r => setSummary(r.data));
  }, []);

  const stats = [
    {
      label: 'Total Students',
      value: summary?.total_students ?? '—',
      icon: Users,
      color: 'text-blue-400',
      bg: 'bg-blue-900/30',
      href: '/school/students',
    },
    {
      label: 'Fees This Month',
      value: summary ? `PKR ${(summary.fees_this_month || 0).toLocaleString()}` : '—',
      icon: DollarSign,
      color: 'text-green-400',
      bg: 'bg-green-900/30',
      href: '/school/fees',
    },
    {
      label: 'Attendance Today',
      value: summary ? `${summary.attendance_today_pct}%` : '—',
      icon: CalendarCheck,
      color: 'text-yellow-400',
      bg: 'bg-yellow-900/30',
      href: '/school/attendance',
    },
  ];

  return (
    <div className="p-6 space-y-6">
      <PageHeader title="School Management" />

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {stats.map(s => (
          <Link key={s.label} href={s.href}>
            <div className={`${s.bg} border border-gray-200 rounded-xl p-6 hover:border-gray-200 transition-colors cursor-pointer`}>
              <div className="flex items-center justify-between mb-4">
                <s.icon className={s.color} size={24} />
              </div>
              <div className="text-3xl font-bold text-[#101828]">{s.value}</div>
              <div className="text-sm text-gray-400 mt-2">{s.label}</div>
            </div>
          </Link>
        ))}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {[
          { label: 'Manage Students', href: '/school/students', desc: 'Add, view and manage student records' },
          { label: 'Fee Collection', href: '/school/fees', desc: 'Collect fees and view defaulters' },
          { label: 'Attendance', href: '/school/attendance', desc: 'Mark and track class attendance' },
        ].map(a => (
          <Link key={a.href} href={a.href}>
            <div className="bg-white border border-gray-200 rounded-xl p-5 hover:border-gray-200 transition-colors cursor-pointer">
              <h3 className="font-semibold text-[#101828] mb-1">{a.label}</h3>
              <p className="text-sm text-gray-400">{a.desc}</p>
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}

'use client';

import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { PageHeader } from '@/components/ui/PageHeader';
import { Factory, ClipboardList, CheckSquare, Layers, TrendingUp, AlertCircle } from 'lucide-react';
import Link from 'next/link';

export default function ManufacturingDashboard() {
  const { data: wos } = useQuery({
    queryKey: ['work-orders-all'],
    queryFn: () => api.get('/manufacturing/work-orders').then(r => r.data),
  });
  const { data: boms } = useQuery({
    queryKey: ['boms-all'],
    queryFn: () => api.get('/manufacturing/bom').then(r => r.data),
  });
  const { data: qcs } = useQuery({
    queryKey: ['qc-all'],
    queryFn: () => api.get('/manufacturing/quality').then(r => r.data),
  });

  const woList = wos || [];
  const bomList = boms || [];
  const qcList = qcs || [];

  const inProgress = woList.filter((w: any) => w.status === 'in_progress').length;
  const completed = woList.filter((w: any) => w.status === 'completed').length;
  const pending = woList.filter((w: any) => w.status === 'draft' || w.status === 'confirmed').length;
  const qcFailed = qcList.filter((q: any) => q.status === 'failed').length;

  const stats = [
    { label: 'Active BOMs', value: bomList.filter((b: any) => b.status === 'active').length, icon: Layers, color: 'bg-blue-50 text-blue-600', href: '/manufacturing/bom' },
    { label: 'In Progress', value: inProgress, icon: Factory, color: 'bg-yellow-50 text-yellow-600', href: '/manufacturing/work-orders?status=in_progress' },
    { label: 'Pending WOs', value: pending, icon: ClipboardList, color: 'bg-purple-50 text-purple-600', href: '/manufacturing/work-orders' },
    { label: 'QC Failed', value: qcFailed, icon: AlertCircle, color: 'bg-red-50 text-red-600', href: '/manufacturing/quality' },
    { label: 'Completed', value: completed, icon: TrendingUp, color: 'bg-green-50 text-green-600', href: '/manufacturing/work-orders?status=completed' },
    { label: 'QC Checks', value: qcList.length, icon: CheckSquare, color: 'bg-indigo-50 text-indigo-600', href: '/manufacturing/quality' },
  ];

  const recentWOs = woList.slice(0, 5);

  return (
    <div className="p-6 space-y-6">
      <PageHeader title="Manufacturing" subtitle="Production overview & status" />

      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
        {stats.map(s => (
          <Link key={s.label} href={s.href} className="bg-white rounded-xl border p-4 hover:shadow-md transition-shadow">
            <div className={`inline-flex p-2 rounded-lg ${s.color} mb-3`}>
              <s.icon size={20} />
            </div>
            <div className="text-2xl font-bold text-gray-900">{s.value}</div>
            <div className="text-xs text-gray-500 mt-1">{s.label}</div>
          </Link>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Recent Work Orders */}
        <div className="bg-white rounded-xl border p-5">
          <div className="flex justify-between items-center mb-4">
            <h3 className="font-semibold text-gray-900">Recent Work Orders</h3>
            <Link href="/manufacturing/work-orders" className="text-sm text-blue-600 hover:underline">View all</Link>
          </div>
          {recentWOs.length === 0 ? (
            <p className="text-gray-400 text-sm text-center py-6">No work orders yet</p>
          ) : (
            <div className="space-y-3">
              {recentWOs.map((wo: any) => (
                <div key={wo.id} className="flex items-center justify-between py-2 border-b last:border-0">
                  <div>
                    <p className="text-sm font-medium text-gray-900">{wo.wo_no}</p>
                    <p className="text-xs text-gray-500">{wo.product_name}</p>
                  </div>
                  <span className={`text-xs px-2 py-1 rounded-full font-medium ${
                    wo.status === 'completed' ? 'bg-green-100 text-green-700' :
                    wo.status === 'in_progress' ? 'bg-yellow-100 text-yellow-700' :
                    wo.status === 'cancelled' ? 'bg-red-100 text-red-700' :
                    'bg-gray-100 text-gray-600'
                  }`}>
                    {wo.status.replace('_', ' ')}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Quick links */}
        <div className="bg-white rounded-xl border p-5">
          <h3 className="font-semibold text-gray-900 mb-4">Quick Actions</h3>
          <div className="space-y-3">
            {[
              { label: 'Create Bill of Materials', href: '/manufacturing/bom', icon: Layers, desc: 'Define product components & recipes' },
              { label: 'New Work Order', href: '/manufacturing/work-orders', icon: ClipboardList, desc: 'Schedule a production run' },
              { label: 'Record QC Check', href: '/manufacturing/quality', icon: CheckSquare, desc: 'Log quality inspection results' },
            ].map(a => (
              <Link key={a.href} href={a.href} className="flex items-center gap-3 p-3 rounded-lg hover:bg-gray-50 transition-colors">
                <div className="bg-blue-50 text-blue-600 p-2 rounded-lg">
                  <a.icon size={18} />
                </div>
                <div>
                  <p className="text-sm font-medium text-gray-900">{a.label}</p>
                  <p className="text-xs text-gray-500">{a.desc}</p>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

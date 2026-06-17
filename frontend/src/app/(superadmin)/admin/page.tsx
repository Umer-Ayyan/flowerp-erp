'use client';

import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import { api } from '@/lib/api';
import { useAuthStore } from '@/store/auth.store';
import { useRouter } from 'next/navigation';
import {
  Building2, Users, ShoppingCart, FileText, Play,
  Shield, Trash2, ChevronDown, RefreshCw, LogOut,
  TrendingUp, Globe, AlertTriangle, CheckCircle, XCircle, Layers, Zap
} from 'lucide-react';
import toast from 'react-hot-toast';

const STATUS_COLORS: Record<string, string> = {
  active:    'bg-emerald-500/20 text-emerald-400 border-emerald-500/30',
  trial:     'bg-blue-500/20 text-blue-400 border-blue-500/30',
  suspended: 'bg-red-500/20 text-red-400 border-red-500/30',
};

const PLAN_COLORS: Record<string, string> = {
  trial:      'bg-gray-500/20 text-gray-400',
  starter:    'bg-violet-500/20 text-violet-400',
  growth:     'bg-blue-500/20 text-blue-400',
  enterprise: 'bg-amber-500/20 text-amber-400',
};

export default function SuperAdminPage() {
  const { user, logout } = useAuthStore();
  const router = useRouter();
  const qc = useQueryClient();
  const [selectedOrg, setSelectedOrg] = useState<any>(null);

  // Guard
  if (user && !user.is_superuser) {
    router.replace('/dashboard');
    return null;
  }

  const { data: stats } = useQuery({
    queryKey: ['admin-stats'],
    queryFn: () => api.get('/auth/superadmin/stats').then(r => r.data),
  });

  const { data: orgs, isLoading } = useQuery({
    queryKey: ['admin-orgs'],
    queryFn: () => api.get('/auth/superadmin/organizations').then(r => r.data),
  });

  const { data: orgUsers } = useQuery({
    queryKey: ['admin-org-users', selectedOrg?.id],
    queryFn: () => api.get(`/auth/superadmin/organizations/${selectedOrg.id}/users`).then(r => r.data),
    enabled: !!selectedOrg,
  });

  const statusMutation = useMutation({
    mutationFn: ({ orgId, status }: { orgId: string; status: string }) =>
      api.patch(`/auth/superadmin/organizations/${orgId}/status`, { status }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['admin-orgs'] }); toast.success('Status updated'); },
    onError: () => toast.error('Failed to update status'),
  });

  const planMutation = useMutation({
    mutationFn: ({ orgId, plan }: { orgId: string; plan: string }) =>
      api.patch(`/auth/superadmin/organizations/${orgId}/plan`, { plan }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['admin-orgs'] }); toast.success('Plan updated'); },
    onError: () => toast.error('Failed to update plan'),
  });

  const cleanupMutation = useMutation({
    mutationFn: () => api.post('/auth/superadmin/cleanup-demo'),
    onSuccess: (r) => {
      qc.invalidateQueries({ queryKey: ['admin-stats', 'admin-orgs'] });
      toast.success(`Cleaned up ${r.data.deleted} demo orgs`);
    },
  });

  const STAT_CARDS = [
    { label: 'Total Orgs',    value: stats?.total_orgs ?? '—',     icon: Building2,    color: 'from-violet-600 to-purple-700' },
    { label: 'Active Orgs',   value: stats?.active_orgs ?? '—',    icon: CheckCircle,  color: 'from-emerald-600 to-teal-700' },
    { label: 'Demo Sessions', value: stats?.demo_orgs ?? '—',      icon: Play,         color: 'from-blue-600 to-cyan-700' },
    { label: 'Total Users',   value: stats?.total_users ?? '—',    icon: Users,        color: 'from-pink-600 to-rose-700' },
    { label: 'Total Orders',  value: stats?.total_orders ?? '—',   icon: ShoppingCart, color: 'from-orange-600 to-amber-700' },
    { label: 'Total Invoices',value: stats?.total_invoices ?? '—', icon: FileText,     color: 'from-indigo-600 to-violet-700' },
  ];

  return (
    <div className="min-h-screen bg-[#060612] text-white">

      {/* Header */}
      <div className="border-b border-white/5 bg-[#09091f]/80 backdrop-blur-xl sticky top-0 z-10">
        <div className="max-w-7xl mx-auto px-6 h-14 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-xl flex items-center justify-center"
              style={{ background: 'linear-gradient(135deg, #7c3aed, #f97316)' }}>
              <Zap className="w-4 h-4 text-white" />
            </div>
            <div>
              <span className="font-bold text-sm">Flow<span className="text-violet-400">ERP</span></span>
              <span className="ml-2 text-[10px] font-semibold text-violet-400 bg-violet-500/15 border border-violet-500/25 px-2 py-0.5 rounded-full">SUPER ADMIN</span>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <button
              onClick={() => cleanupMutation.mutate()}
              disabled={cleanupMutation.isPending}
              className="flex items-center gap-2 text-xs text-orange-400 border border-orange-500/25 bg-orange-500/10 hover:bg-orange-500/20 px-3 py-1.5 rounded-lg transition-colors disabled:opacity-50"
            >
              <Trash2 className="w-3.5 h-3.5" />
              {cleanupMutation.isPending ? 'Cleaning…' : 'Cleanup Demo Orgs'}
            </button>
            <button onClick={() => qc.invalidateQueries()} className="p-2 text-gray-500 hover:text-gray-300 transition-colors">
              <RefreshCw className="w-4 h-4" />
            </button>
            <button onClick={logout} className="p-2 text-gray-500 hover:text-red-400 transition-colors">
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-6 py-8 space-y-8">

        {/* Stat cards */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
          {STAT_CARDS.map(({ label, value, icon: Icon, color }, i) => (
            <motion.div
              key={label}
              initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.06 }}
              className="bg-white/[0.03] border border-white/8 rounded-2xl p-5"
            >
              <div className={`w-9 h-9 rounded-xl bg-gradient-to-br ${color} flex items-center justify-center mb-3`}>
                <Icon className="w-4 h-4 text-white" />
              </div>
              <p className="text-2xl font-extrabold text-white">{value}</p>
              <p className="text-xs text-gray-500 mt-1">{label}</p>
            </motion.div>
          ))}
        </div>

        <div className="grid lg:grid-cols-3 gap-6">

          {/* Org list */}
          <div className="lg:col-span-2 bg-white/[0.03] border border-white/8 rounded-2xl overflow-hidden">
            <div className="px-5 py-4 border-b border-white/5 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Globe className="w-4 h-4 text-violet-400" />
                <h2 className="font-bold text-sm text-white">Organizations</h2>
              </div>
              <span className="text-xs text-gray-500">{orgs?.length ?? 0} total</span>
            </div>
            <div className="divide-y divide-white/5 max-h-[560px] overflow-y-auto">
              {isLoading ? (
                <div className="p-8 text-center text-gray-600 text-sm">Loading…</div>
              ) : orgs?.map((org: any) => (
                <motion.div
                  key={org.id}
                  whileHover={{ backgroundColor: 'rgba(255,255,255,0.02)' }}
                  onClick={() => setSelectedOrg(org.id === selectedOrg?.id ? null : org)}
                  className={`px-5 py-4 cursor-pointer transition-colors ${selectedOrg?.id === org.id ? 'bg-violet-500/5 border-l-2 border-violet-500' : ''}`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <p className="text-sm font-semibold text-white truncate">{org.name}</p>
                        <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border ${STATUS_COLORS[org.status] || STATUS_COLORS.trial}`}>
                          {org.status}
                        </span>
                        <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${PLAN_COLORS[org.plan] || ''}`}>
                          {org.plan}
                        </span>
                      </div>
                      <p className="text-xs text-gray-500 mt-0.5">{org.slug} · {org.city || 'No city'}</p>
                    </div>
                    <div className="flex flex-col gap-1.5 shrink-0">
                      {/* Status changer */}
                      <select
                        value={org.status}
                        onClick={e => e.stopPropagation()}
                        onChange={e => statusMutation.mutate({ orgId: org.id, status: e.target.value })}
                        className="text-[10px] bg-white/5 border border-white/10 text-gray-400 rounded-lg px-2 py-1 focus:outline-none"
                      >
                        <option value="active">Active</option>
                        <option value="trial">Trial</option>
                        <option value="suspended">Suspended</option>
                      </select>
                      {/* Plan changer */}
                      <select
                        value={org.plan}
                        onClick={e => e.stopPropagation()}
                        onChange={e => planMutation.mutate({ orgId: org.id, plan: e.target.value })}
                        className="text-[10px] bg-white/5 border border-white/10 text-gray-400 rounded-lg px-2 py-1 focus:outline-none"
                      >
                        <option value="trial">Trial</option>
                        <option value="starter">Starter</option>
                        <option value="growth">Growth</option>
                        <option value="enterprise">Enterprise</option>
                      </select>
                    </div>
                  </div>
                  <p className="text-[10px] text-gray-600 mt-1">
                    Created {new Date(org.created_at).toLocaleDateString('en-PK')}
                  </p>
                </motion.div>
              ))}
            </div>
          </div>

          {/* Org detail / users panel */}
          <div className="bg-white/[0.03] border border-white/8 rounded-2xl overflow-hidden">
            {!selectedOrg ? (
              <div className="h-full flex flex-col items-center justify-center p-8 text-center">
                <Building2 className="w-10 h-10 text-white/10 mb-3" />
                <p className="text-sm text-gray-600">Click an organization to view its users</p>
              </div>
            ) : (
              <>
                <div className="px-5 py-4 border-b border-white/5">
                  <div className="flex items-center gap-2">
                    <Users className="w-4 h-4 text-violet-400" />
                    <h2 className="font-bold text-sm text-white">Users — {selectedOrg.name}</h2>
                  </div>
                </div>
                <div className="divide-y divide-white/5 max-h-[500px] overflow-y-auto">
                  {!orgUsers ? (
                    <div className="p-6 text-center text-gray-600 text-sm">Loading…</div>
                  ) : orgUsers.length === 0 ? (
                    <div className="p-6 text-center text-gray-600 text-sm">No users</div>
                  ) : orgUsers.map((u: any) => (
                    <div key={u.id} className="px-5 py-3">
                      <div className="flex items-center justify-between gap-2">
                        <div>
                          <p className="text-sm text-white font-medium">{u.full_name}</p>
                          <p className="text-xs text-gray-500">{u.email}</p>
                          <p className="text-[10px] text-gray-600 mt-0.5">
                            Last login: {u.last_login_at ? new Date(u.last_login_at).toLocaleDateString('en-PK') : 'Never'}
                          </p>
                        </div>
                        <div className="flex flex-col items-end gap-1">
                          <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                            u.status === 'active' ? 'bg-emerald-500/20 text-emerald-400' : 'bg-red-500/20 text-red-400'
                          }`}>{u.status}</span>
                          {u.is_superuser && (
                            <span className="text-[10px] text-violet-400 font-semibold flex items-center gap-1">
                              <Shield className="w-3 h-3" /> Admin
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>
        </div>

        {/* Quick nav */}
        <div className="flex items-center gap-3 flex-wrap">
          <button onClick={() => router.push('/dashboard')}
            className="text-sm text-gray-400 border border-white/10 hover:border-white/20 px-4 py-2 rounded-xl hover:bg-white/5 transition-colors">
            ← Back to Dashboard
          </button>
          <button onClick={() => router.push('/home')}
            className="text-sm text-gray-400 border border-white/10 hover:border-white/20 px-4 py-2 rounded-xl hover:bg-white/5 transition-colors">
            View Landing Page
          </button>
        </div>
      </div>
    </div>
  );
}

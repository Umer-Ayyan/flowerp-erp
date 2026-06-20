'use client';

import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { formatCurrency } from '@/lib/utils';
import { motion, type Variants } from 'framer-motion';
import Link from 'next/link';
import {
  TrendingUp, Trophy, Target, Clock, Calendar,
  Plus, Activity, Users, Building2, BarChart3,
  ArrowRight, Zap,
} from 'lucide-react';

const container: Variants = {
  hidden: {},
  show: { transition: { staggerChildren: 0.06 } },
};
const item: Variants = {
  hidden: { opacity: 0, y: 16 },
  show: { opacity: 1, y: 0, transition: { type: 'spring', stiffness: 300, damping: 24 } },
};

const STAGE_COLORS: Record<string, string> = {
  New: 'bg-blue-500',
  Contacted: 'bg-indigo-500',
  Qualified: 'bg-amber-500',
  Proposal: 'bg-violet-500',
  Negotiation: 'bg-orange-500',
  Won: 'bg-emerald-500',
};

const SOURCE_COLORS = [
  'bg-blue-500', 'bg-violet-500', 'bg-amber-500', 'bg-emerald-500',
  'bg-pink-500', 'bg-cyan-500', 'bg-orange-500',
];

export default function CRMDashboardPage() {
  const { data: summary, isLoading } = useQuery({
    queryKey: ['crm-summary'],
    queryFn: () => api.get('/crm/reports/summary?days=30').then(r => r.data),
    refetchInterval: 60000,
  });

  const { data: pipeline } = useQuery({
    queryKey: ['crm-pipeline'],
    queryFn: () => api.get('/crm/leads/pipeline').then(r => r.data),
  });

  const { data: activities } = useQuery({
    queryKey: ['crm-activities-today'],
    queryFn: () => api.get('/crm/activities?status=pending&upcoming_days=1').then(r => r.data),
  });

  const s = summary || {};
  const stages: any[] = pipeline?.stages || [];
  const maxStageValue = Math.max(...stages.map((st: any) => st.total_value || 0), 1);
  const bySource: [string, number][] = Object.entries(s.leads_by_source || {});
  const totalBySource = bySource.reduce((acc, [, v]) => acc + (v as number), 0) || 1;
  const monthlyLeads: any[] = s.monthly_leads || [];
  const maxMonthly = Math.max(...monthlyLeads.map((m: any) => Math.max(m.created || 0, m.won || 0)), 1);

  const kpis = [
    {
      title: 'Pipeline Value',
      value: formatCurrency(s.pipeline_value || 0),
      icon: <TrendingUp className="h-5 w-5 text-white" />,
      color: 'bg-blue-500',
      glow: '#3b82f6',
      sub: 'Active leads',
      href: '/crm/pipeline',
    },
    {
      title: 'Won This Month',
      value: formatCurrency(s.won_value_month || 0),
      icon: <Trophy className="h-5 w-5 text-white" />,
      color: 'bg-emerald-500',
      glow: '#10b981',
      sub: `${s.won_count_month || 0} deals closed`,
      href: '/crm/leads',
    },
    {
      title: 'Win Rate',
      value: `${(s.win_rate || 0).toFixed(1)}%`,
      icon: <Target className="h-5 w-5 text-white" />,
      color: 'bg-violet-500',
      glow: '#8b5cf6',
      sub: 'Last 30 days',
      href: '/crm/reports',
    },
    {
      title: 'Overdue Activities',
      value: s.overdue_activities || 0,
      icon: <Clock className="h-5 w-5 text-white" />,
      color: 'bg-red-500',
      glow: '#ef4444',
      sub: 'Needs attention',
      href: '/crm/activities',
    },
    {
      title: "Today's Activities",
      value: s.today_activities || 0,
      icon: <Calendar className="h-5 w-5 text-white" />,
      color: 'bg-amber-500',
      glow: '#f59e0b',
      sub: 'Scheduled today',
      href: '/crm/activities',
    },
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4 }}>
        <div className="flex items-start justify-between">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">CRM Dashboard</h1>
            <p className="text-gray-500 text-sm mt-0.5">Customer relationship overview · Last 30 days</p>
          </div>
          <div className="flex gap-2">
            <Link href="/crm/leads?new=1">
              <button className="flex items-center gap-2 px-4 py-2 bg-violet-600 text-white rounded-xl text-sm font-medium hover:bg-violet-700 transition-colors shadow-sm">
                <Plus className="h-4 w-4" /> New Lead
              </button>
            </Link>
            <Link href="/crm/activities?new=1">
              <button className="flex items-center gap-2 px-4 py-2 bg-white border border-gray-200 text-gray-700 rounded-xl text-sm font-medium hover:bg-gray-50 transition-colors shadow-sm">
                <Activity className="h-4 w-4" /> Log Activity
              </button>
            </Link>
          </div>
        </div>
      </motion.div>

      {/* KPI Cards */}
      {isLoading ? (
        <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
          {[...Array(5)].map((_, i) => (
            <div key={i} className="bg-white rounded-2xl border border-gray-100 p-5 h-28 animate-pulse" />
          ))}
        </div>
      ) : (
        <motion.div
          variants={container}
          initial="hidden"
          animate="show"
          className="grid grid-cols-2 md:grid-cols-5 gap-4"
        >
          {kpis.map((k, i) => (
            <motion.div key={i} variants={item}>
              <Link href={k.href}>
                <div className="bg-white rounded-2xl border border-gray-100 p-5 hover:shadow-md transition-all hover:-translate-y-0.5 cursor-pointer group">
                  <div className="flex items-center justify-between mb-3">
                    <div className={`p-2.5 rounded-xl ${k.color}`}>{k.icon}</div>
                    <ArrowRight className="h-4 w-4 text-gray-300 group-hover:text-gray-400 transition-colors" />
                  </div>
                  <p className="text-xl font-bold text-gray-900">{k.value}</p>
                  <p className="text-sm font-medium text-gray-500 mt-0.5">{k.title}</p>
                  <p className="text-xs text-gray-400 mt-0.5">{k.sub}</p>
                </div>
              </Link>
            </motion.div>
          ))}
        </motion.div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Pipeline Funnel */}
        <div className="lg:col-span-2 bg-white rounded-2xl border border-gray-100 p-6">
          <div className="flex items-center justify-between mb-5">
            <div>
              <h2 className="text-base font-semibold text-gray-900">Pipeline by Stage</h2>
              <p className="text-xs text-gray-400 mt-0.5">Value in each stage</p>
            </div>
            <Link href="/crm/pipeline" className="text-xs text-violet-600 hover:text-violet-700 font-medium flex items-center gap-1">
              View Board <ArrowRight className="h-3 w-3" />
            </Link>
          </div>
          {stages.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12 text-gray-400">
              <BarChart3 className="h-10 w-10 mb-2 opacity-30" />
              <p className="text-sm">No pipeline data yet</p>
            </div>
          ) : (
            <div className="space-y-4">
              {stages.map((stage: any) => (
                <div key={stage.index}>
                  <div className="flex items-center justify-between mb-1.5">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-medium text-gray-700">{stage.name}</span>
                      <span className="text-xs text-gray-400 bg-gray-100 px-2 py-0.5 rounded-full">{stage.count}</span>
                    </div>
                    <div className="text-right">
                      <span className="text-sm font-semibold text-gray-800">{formatCurrency(stage.total_value || 0)}</span>
                      <span className="text-xs text-gray-400 ml-2">weighted: {formatCurrency(stage.weighted_value || 0)}</span>
                    </div>
                  </div>
                  <div className="h-2.5 bg-gray-100 rounded-full overflow-hidden">
                    <motion.div
                      className={`h-full rounded-full ${STAGE_COLORS[stage.name] || 'bg-gray-400'}`}
                      initial={{ width: 0 }}
                      animate={{ width: `${Math.max(((stage.total_value || 0) / maxStageValue) * 100, stage.count > 0 ? 4 : 0)}%` }}
                      transition={{ duration: 0.8, delay: stage.index * 0.1, ease: 'easeOut' }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Leads by Source */}
        <div className="bg-white rounded-2xl border border-gray-100 p-6">
          <div className="flex items-center justify-between mb-5">
            <div>
              <h2 className="text-base font-semibold text-gray-900">Leads by Source</h2>
              <p className="text-xs text-gray-400 mt-0.5">Total: {totalBySource === 1 ? 0 : totalBySource}</p>
            </div>
            <Link href="/crm/reports" className="text-xs text-violet-600 hover:text-violet-700 font-medium">
              Details
            </Link>
          </div>
          {bySource.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12 text-gray-400">
              <Users className="h-10 w-10 mb-2 opacity-30" />
              <p className="text-sm">No source data</p>
            </div>
          ) : (
            <div className="space-y-3">
              {bySource.sort((a, b) => (b[1] as number) - (a[1] as number)).map(([source, count], i) => (
                <div key={source}>
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-sm text-gray-600 capitalize">{source.replace(/_/g, ' ')}</span>
                    <span className="text-sm font-semibold text-gray-800">{count as number}</span>
                  </div>
                  <div className="h-2 bg-gray-100 rounded-full overflow-hidden">
                    <motion.div
                      className={`h-full rounded-full ${SOURCE_COLORS[i % SOURCE_COLORS.length]}`}
                      initial={{ width: 0 }}
                      animate={{ width: `${((count as number) / totalBySource) * 100}%` }}
                      transition={{ duration: 0.7, delay: i * 0.08 }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Monthly Trend + Today's Activities */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Monthly Bar Chart */}
        <div className="lg:col-span-2 bg-white rounded-2xl border border-gray-100 p-6">
          <div className="flex items-center justify-between mb-5">
            <div>
              <h2 className="text-base font-semibold text-gray-900">Monthly Trend</h2>
              <p className="text-xs text-gray-400 mt-0.5">Leads created vs won value</p>
            </div>
            <div className="flex items-center gap-4 text-xs text-gray-500">
              <span className="flex items-center gap-1"><span className="h-2 w-3 rounded bg-violet-500 inline-block" /> Leads Created</span>
              <span className="flex items-center gap-1"><span className="h-2 w-3 rounded bg-emerald-500 inline-block" /> Deals Won</span>
            </div>
          </div>
          {monthlyLeads.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12 text-gray-400">
              <BarChart3 className="h-10 w-10 mb-2 opacity-30" />
              <p className="text-sm">No trend data available</p>
            </div>
          ) : (
            <div className="flex items-end gap-3 h-40">
              {monthlyLeads.map((m: any, i: number) => (
                <div key={i} className="flex-1 flex flex-col items-center gap-1">
                  <div className="w-full flex items-end gap-0.5 h-32">
                    <motion.div
                      className="flex-1 bg-violet-100 rounded-t-md relative group cursor-default"
                      initial={{ height: 0 }}
                      animate={{ height: `${((m.created || 0) / maxMonthly) * 100}%` }}
                      transition={{ duration: 0.6, delay: i * 0.05 }}
                      title={`${m.created} leads`}
                    >
                      <div className="absolute -top-6 left-1/2 -translate-x-1/2 text-xs font-semibold text-violet-700 opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap">
                        {m.created}
                      </div>
                    </motion.div>
                    <motion.div
                      className="flex-1 bg-emerald-400 rounded-t-md relative group cursor-default"
                      initial={{ height: 0 }}
                      animate={{ height: `${((m.won || 0) / maxMonthly) * 100}%` }}
                      transition={{ duration: 0.6, delay: i * 0.05 + 0.05 }}
                      title={`${m.won} won`}
                    >
                      <div className="absolute -top-6 left-1/2 -translate-x-1/2 text-xs font-semibold text-emerald-700 opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap">
                        {m.won}
                      </div>
                    </motion.div>
                  </div>
                  <span className="text-xs text-gray-400 text-center">{m.month}</span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Quick Actions + Today's Activities */}
        <div className="space-y-4">
          {/* Quick Actions */}
          <div className="bg-white rounded-2xl border border-gray-100 p-5">
            <h2 className="text-sm font-semibold text-gray-900 mb-3 flex items-center gap-2">
              <Zap className="h-4 w-4 text-amber-500" /> Quick Actions
            </h2>
            <div className="space-y-2">
              {[
                { label: 'New Lead', href: '/crm/leads?new=1', icon: <Plus className="h-4 w-4" />, color: 'bg-violet-50 text-violet-700 hover:bg-violet-100' },
                { label: 'Add Contact', href: '/crm/contacts?new=1', icon: <Users className="h-4 w-4" />, color: 'bg-blue-50 text-blue-700 hover:bg-blue-100' },
                { label: 'Add Company', href: '/crm/companies?new=1', icon: <Building2 className="h-4 w-4" />, color: 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100' },
                { label: 'Log Activity', href: '/crm/activities?new=1', icon: <Activity className="h-4 w-4" />, color: 'bg-amber-50 text-amber-700 hover:bg-amber-100' },
                { label: 'View Reports', href: '/crm/reports', icon: <BarChart3 className="h-4 w-4" />, color: 'bg-gray-50 text-gray-700 hover:bg-gray-100' },
              ].map((action) => (
                <Link key={action.href} href={action.href}>
                  <div className={`flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-sm font-medium transition-colors cursor-pointer ${action.color}`}>
                    {action.icon} {action.label}
                  </div>
                </Link>
              ))}
            </div>
          </div>

          {/* Today's Activity count */}
          <div className="bg-gradient-to-br from-violet-500 to-violet-600 rounded-2xl p-5 text-white">
            <p className="text-xs font-medium text-violet-200 uppercase tracking-wide mb-1">Today</p>
            <p className="text-3xl font-bold">{activities?.items?.length || 0}</p>
            <p className="text-sm text-violet-200 mt-0.5">Activities pending</p>
            <Link href="/crm/activities" className="mt-3 flex items-center gap-1 text-xs text-white/80 hover:text-white transition-colors">
              View all <ArrowRight className="h-3 w-3" />
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}

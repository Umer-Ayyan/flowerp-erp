'use client';

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { formatCurrency } from '@/lib/utils';
import { motion } from 'framer-motion';
import {
  BarChart3, TrendingUp, Trophy, Target, Users,
  DollarSign, ArrowUpRight, ArrowDownRight, RefreshCw,
} from 'lucide-react';

const STAGE_COLORS = [
  'bg-blue-500', 'bg-indigo-500', 'bg-amber-500', 'bg-violet-500', 'bg-orange-500', 'bg-emerald-500',
];
const STAGE_LIGHT = [
  'bg-blue-50 text-blue-700', 'bg-indigo-50 text-indigo-700', 'bg-amber-50 text-amber-700',
  'bg-violet-50 text-violet-700', 'bg-orange-50 text-orange-700', 'bg-emerald-50 text-emerald-700',
];
const SOURCE_COLORS = [
  'bg-blue-500', 'bg-violet-500', 'bg-amber-500', 'bg-emerald-500',
  'bg-pink-500', 'bg-cyan-500', 'bg-orange-500',
];

const PERIODS = [
  { label: '7 days', value: 7 },
  { label: '30 days', value: 30 },
  { label: '90 days', value: 90 },
  { label: '180 days', value: 180 },
];

function BigNumber({ value, label, sub, color }: { value: string | number; label: string; sub?: string; color: string }) {
  return (
    <div className={`rounded-2xl p-6 ${color} text-white`}>
      <p className="text-sm font-medium opacity-80 mb-1">{label}</p>
      <p className="text-4xl font-black">{value}</p>
      {sub && <p className="text-sm opacity-70 mt-1">{sub}</p>}
    </div>
  );
}

export default function CRMReportsPage() {
  const [days, setDays] = useState(30);
  const [refreshKey, setRefreshKey] = useState(0);

  const { data: summary, isLoading } = useQuery({
    queryKey: ['crm-reports-summary', days, refreshKey],
    queryFn: () => api.get(`/crm/reports/summary?days=${days}`).then(r => r.data),
    staleTime: 5 * 60 * 1000,
  });

  const { data: pipeline } = useQuery({
    queryKey: ['crm-pipeline-report', refreshKey],
    queryFn: () => api.get('/crm/leads/pipeline').then(r => r.data),
    staleTime: 5 * 60 * 1000,
  });

  const s = summary || {};
  const stages: any[] = pipeline?.stages || [];
  const maxStageCount = Math.max(...stages.map((st: any) => st.count || 0), 1);
  const maxStageValue = Math.max(...stages.map((st: any) => st.total_value || 0), 1);

  const bySource: [string, number][] = Object.entries(s.leads_by_source || {});
  const totalBySource = bySource.reduce((acc, [, v]) => acc + (v as number), 0) || 1;
  const sortedSources = bySource.sort((a, b) => (b[1] as number) - (a[1] as number));

  const monthlyLeads: any[] = s.monthly_leads || [];
  const maxCreated = Math.max(...monthlyLeads.map((m: any) => m.created || 0), 1);
  const maxWonValue = Math.max(...monthlyLeads.map((m: any) => m.won_value || 0), 1);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-start justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">CRM Reports</h1>
          <p className="text-gray-500 text-sm mt-0.5">Pipeline analytics and performance metrics</p>
        </div>
        <div className="flex items-center gap-2">
          {/* Period selector */}
          <div className="flex border border-gray-200 rounded-xl overflow-hidden">
            {PERIODS.map(p => (
              <button
                key={p.value}
                onClick={() => setDays(p.value)}
                className={`px-3 py-2 text-xs font-medium transition-colors ${days === p.value ? 'bg-violet-600 text-white' : 'text-gray-500 hover:bg-gray-50'}`}
              >
                {p.label}
              </button>
            ))}
          </div>
          <button
            onClick={() => setRefreshKey(k => k + 1)}
            className="p-2 border border-gray-200 rounded-xl text-gray-500 hover:bg-gray-50 hover:text-violet-600 transition-colors"
            title="Refresh"
          >
            <RefreshCw className="h-4 w-4" />
          </button>
        </div>
      </div>

      {isLoading ? (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {[...Array(4)].map((_, i) => <div key={i} className="h-32 bg-gray-100 rounded-2xl animate-pulse" />)}
        </div>
      ) : (
        <>
          {/* Big KPIs */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0 }}>
              <BigNumber
                value={`${(s.win_rate || 0).toFixed(1)}%`}
                label="Win Rate"
                sub={`Last ${days} days`}
                color="bg-gradient-to-br from-violet-500 to-violet-600"
              />
            </motion.div>
            <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.07 }}>
              <BigNumber
                value={formatCurrency(s.won_value_month || 0)}
                label="Won Value"
                sub={`${s.won_count_month || 0} deals`}
                color="bg-gradient-to-br from-emerald-500 to-emerald-600"
              />
            </motion.div>
            <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.14 }}>
              <BigNumber
                value={formatCurrency(s.pipeline_value || 0)}
                label="Pipeline Value"
                sub="Active deals"
                color="bg-gradient-to-br from-blue-500 to-blue-600"
              />
            </motion.div>
            <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.21 }}>
              <BigNumber
                value={formatCurrency(s.avg_deal_size || 0)}
                label="Avg Deal Size"
                sub="Per won lead"
                color="bg-gradient-to-br from-amber-500 to-amber-600"
              />
            </motion.div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Pipeline Funnel */}
            <div className="bg-white rounded-2xl border border-gray-100 p-6">
              <div className="flex items-center gap-2 mb-5">
                <TrendingUp className="h-5 w-5 text-violet-500" />
                <div>
                  <h2 className="text-base font-semibold text-gray-900">Pipeline Funnel</h2>
                  <p className="text-xs text-gray-400">Count and value by stage</p>
                </div>
              </div>

              {stages.length === 0 ? (
                <div className="py-10 text-center text-gray-400">
                  <BarChart3 className="h-10 w-10 mx-auto mb-2 opacity-30" />
                  <p className="text-sm">No pipeline data</p>
                </div>
              ) : (
                <div className="space-y-4">
                  {stages.map((stage: any, i: number) => (
                    <div key={stage.index}>
                      <div className="flex items-center justify-between mb-1.5">
                        <div className="flex items-center gap-2">
                          <span className={`px-2 py-0.5 rounded-lg text-xs font-semibold ${STAGE_LIGHT[i % STAGE_LIGHT.length]}`}>
                            {stage.name}
                          </span>
                          <span className="text-xs text-gray-400">{stage.count} leads</span>
                        </div>
                        <div className="text-right">
                          <span className="text-sm font-bold text-gray-800">{formatCurrency(stage.total_value || 0)}</span>
                          <span className="text-xs text-gray-400 ml-1.5">({formatCurrency(stage.weighted_value || 0)} wtd)</span>
                        </div>
                      </div>
                      {/* Dual bar: count + value */}
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <span className="text-xs text-gray-400 w-10 text-right">{stage.count}</span>
                          <div className="flex-1 h-2 bg-gray-100 rounded-full overflow-hidden">
                            <motion.div
                              className={`h-full rounded-full ${STAGE_COLORS[i % STAGE_COLORS.length]}`}
                              initial={{ width: 0 }}
                              animate={{ width: `${(stage.count / maxStageCount) * 100}%` }}
                              transition={{ duration: 0.7, delay: i * 0.08 }}
                            />
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="text-xs text-gray-400 w-10 text-right shrink-0" />
                          <div className="flex-1 h-1.5 bg-gray-100 rounded-full overflow-hidden">
                            <motion.div
                              className={`h-full rounded-full opacity-40 ${STAGE_COLORS[i % STAGE_COLORS.length]}`}
                              initial={{ width: 0 }}
                              animate={{ width: `${((stage.total_value || 0) / maxStageValue) * 100}%` }}
                              transition={{ duration: 0.7, delay: i * 0.08 + 0.05 }}
                            />
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* By Source */}
            <div className="bg-white rounded-2xl border border-gray-100 p-6">
              <div className="flex items-center gap-2 mb-5">
                <Users className="h-5 w-5 text-blue-500" />
                <div>
                  <h2 className="text-base font-semibold text-gray-900">Leads by Source</h2>
                  <p className="text-xs text-gray-400">Where leads come from</p>
                </div>
              </div>

              {sortedSources.length === 0 ? (
                <div className="py-10 text-center text-gray-400">
                  <Users className="h-10 w-10 mx-auto mb-2 opacity-30" />
                  <p className="text-sm">No source data</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {sortedSources.map(([source, count], i) => {
                    const pct = Math.round(((count as number) / totalBySource) * 100);
                    return (
                      <div key={source}>
                        <div className="flex items-center justify-between mb-1.5">
                          <div className="flex items-center gap-2">
                            <div className={`h-2.5 w-2.5 rounded-full ${SOURCE_COLORS[i % SOURCE_COLORS.length]}`} />
                            <span className="text-sm text-gray-700 capitalize">{source.replace(/_/g, ' ')}</span>
                          </div>
                          <div className="flex items-center gap-2">
                            <span className="text-sm font-bold text-gray-800">{count as number}</span>
                            <span className="text-xs text-gray-400 w-8 text-right">{pct}%</span>
                          </div>
                        </div>
                        <div className="h-2 bg-gray-100 rounded-full overflow-hidden">
                          <motion.div
                            className={`h-full rounded-full ${SOURCE_COLORS[i % SOURCE_COLORS.length]}`}
                            initial={{ width: 0 }}
                            animate={{ width: `${pct}%` }}
                            transition={{ duration: 0.7, delay: i * 0.06 }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Source totals */}
              {sortedSources.length > 0 && (
                <div className="mt-5 pt-4 border-t border-gray-100 flex items-center justify-between">
                  <span className="text-xs text-gray-400">Total leads from sources</span>
                  <span className="text-sm font-bold text-gray-800">{totalBySource === 1 ? 0 : totalBySource}</span>
                </div>
              )}
            </div>
          </div>

          {/* Monthly Trend - leads created vs won value */}
          <div className="bg-white rounded-2xl border border-gray-100 p-6">
            <div className="flex items-center justify-between mb-5">
              <div className="flex items-center gap-2">
                <BarChart3 className="h-5 w-5 text-emerald-500" />
                <div>
                  <h2 className="text-base font-semibold text-gray-900">Monthly Performance</h2>
                  <p className="text-xs text-gray-400">Leads created vs won value over time</p>
                </div>
              </div>
              <div className="flex items-center gap-4 text-xs text-gray-500">
                <span className="flex items-center gap-1.5"><span className="h-3 w-3 rounded bg-violet-400 inline-block" /> Leads Created</span>
                <span className="flex items-center gap-1.5"><span className="h-3 w-3 rounded bg-emerald-400 inline-block" /> Won Value</span>
              </div>
            </div>

            {monthlyLeads.length === 0 ? (
              <div className="py-12 text-center text-gray-400">
                <BarChart3 className="h-10 w-10 mx-auto mb-2 opacity-30" />
                <p className="text-sm">No monthly data available</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <div className="flex items-end gap-3 h-52 min-w-max px-2 pb-1">
                  {monthlyLeads.map((m: any, i: number) => (
                    <div key={i} className="flex flex-col items-center gap-1 w-16">
                      {/* Value labels */}
                      <div className="flex gap-1 w-full items-end h-44">
                        {/* Leads bar */}
                        <div className="flex-1 flex flex-col items-center relative group">
                          <motion.div
                            className="w-full bg-violet-400 rounded-t-md cursor-default"
                            initial={{ height: 0 }}
                            animate={{ height: `${((m.created || 0) / maxCreated) * 100}%` }}
                            transition={{ duration: 0.6, delay: i * 0.04 }}
                            style={{ minHeight: m.created > 0 ? 4 : 0 }}
                          />
                          <div className="absolute -top-5 left-1/2 -translate-x-1/2 text-xs font-semibold text-violet-700 opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap bg-white px-1 rounded shadow-sm border border-violet-100">
                            {m.created} leads
                          </div>
                        </div>
                        {/* Won value bar (normalized separately) */}
                        <div className="flex-1 flex flex-col items-center relative group">
                          <motion.div
                            className="w-full bg-emerald-400 rounded-t-md cursor-default"
                            initial={{ height: 0 }}
                            animate={{ height: `${((m.won_value || 0) / maxWonValue) * 100}%` }}
                            transition={{ duration: 0.6, delay: i * 0.04 + 0.05 }}
                            style={{ minHeight: (m.won_value || 0) > 0 ? 4 : 0 }}
                          />
                          <div className="absolute -top-5 left-1/2 -translate-x-1/2 text-xs font-semibold text-emerald-700 opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap bg-white px-1 rounded shadow-sm border border-emerald-100">
                            {formatCurrency(m.won_value || 0)}
                          </div>
                        </div>
                      </div>
                      <span className="text-xs text-gray-400 text-center mt-1">{m.month}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Summary stats row */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {[
              { label: 'Total Leads', value: s.total_leads || 0, icon: <Users className="h-4 w-4 text-blue-500" />, color: 'text-blue-700' },
              { label: 'Active Leads', value: s.active_leads || 0, icon: <TrendingUp className="h-4 w-4 text-violet-500" />, color: 'text-violet-700' },
              { label: 'Leads Won', value: s.won_count_month || 0, icon: <Trophy className="h-4 w-4 text-emerald-500" />, color: 'text-emerald-700' },
              { label: 'Leads Lost', value: s.lost_count_month || 0, icon: <Target className="h-4 w-4 text-red-500" />, color: 'text-red-700' },
            ].map((stat, i) => (
              <motion.div
                key={stat.label}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.06 }}
                className="bg-white border border-gray-100 rounded-2xl p-5"
              >
                <div className="flex items-center gap-2 mb-2">
                  {stat.icon}
                  <span className="text-xs font-medium text-gray-500">{stat.label}</span>
                </div>
                <p className={`text-3xl font-black ${stat.color}`}>{stat.value}</p>
              </motion.div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

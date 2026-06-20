'use client';

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { formatCurrency, formatDate } from '@/lib/utils';
import { motion } from 'framer-motion';
import {
  Building2, DollarSign, Calendar, Clock,
  TrendingUp, AlertCircle, Search,
} from 'lucide-react';
import Link from 'next/link';

const STAGES = [
  { index: 0, name: 'New', color: 'bg-blue-500', light: 'bg-blue-50', border: 'border-blue-200', text: 'text-blue-700' },
  { index: 1, name: 'Contacted', color: 'bg-indigo-500', light: 'bg-indigo-50', border: 'border-indigo-200', text: 'text-indigo-700' },
  { index: 2, name: 'Qualified', color: 'bg-amber-500', light: 'bg-amber-50', border: 'border-amber-200', text: 'text-amber-700' },
  { index: 3, name: 'Proposal', color: 'bg-violet-500', light: 'bg-violet-50', border: 'border-violet-200', text: 'text-violet-700' },
  { index: 4, name: 'Negotiation', color: 'bg-orange-500', light: 'bg-orange-50', border: 'border-orange-200', text: 'text-orange-700' },
  { index: 5, name: 'Won', color: 'bg-emerald-500', light: 'bg-emerald-50', border: 'border-emerald-200', text: 'text-emerald-700' },
];

function daysOld(dateStr: string) {
  const created = new Date(dateStr);
  const now = new Date();
  return Math.floor((now.getTime() - created.getTime()) / (1000 * 60 * 60 * 24));
}

function LeadCard({ lead, stage }: { lead: any; stage: typeof STAGES[0] }) {
  const days = daysOld(lead.created_at);
  const isStale = days > 14;

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      className="bg-white border border-gray-100 rounded-xl p-3.5 hover:shadow-md hover:border-gray-200 transition-all cursor-pointer group"
    >
      <div className="flex items-start justify-between gap-2 mb-2">
        <h4 className="text-sm font-semibold text-gray-900 group-hover:text-violet-700 transition-colors line-clamp-2 leading-tight">
          {lead.title}
        </h4>
        <span className="text-xs font-bold text-gray-700 shrink-0">{lead.probability}%</span>
      </div>

      {lead.company_name && (
        <div className="flex items-center gap-1.5 mb-2">
          <Building2 className="h-3 w-3 text-gray-400 shrink-0" />
          <span className="text-xs text-gray-500 truncate">{lead.company_name}</span>
        </div>
      )}

      <div className="flex items-center justify-between mt-2.5 pt-2.5 border-t border-gray-50">
        <div className="flex items-center gap-1">
          <DollarSign className="h-3 w-3 text-gray-400" />
          <span className="text-xs font-semibold text-gray-700">{formatCurrency(lead.value || 0)}</span>
        </div>
        <div className={`flex items-center gap-1 text-xs ${isStale ? 'text-red-500' : 'text-gray-400'}`}>
          {isStale ? <AlertCircle className="h-3 w-3" /> : <Clock className="h-3 w-3" />}
          <span>{days}d old</span>
        </div>
      </div>

      {lead.expected_close_date && (
        <div className="flex items-center gap-1 mt-1.5">
          <Calendar className="h-3 w-3 text-gray-400" />
          <span className="text-xs text-gray-400">Close: {formatDate(lead.expected_close_date)}</span>
        </div>
      )}
    </motion.div>
  );
}

export default function PipelinePage() {
  const [search, setSearch] = useState('');

  const { data: pipeline, isLoading } = useQuery({
    queryKey: ['crm-pipeline-board'],
    queryFn: () => api.get('/crm/leads/pipeline').then(r => r.data),
    refetchInterval: 30000,
  });

  const stages: any[] = pipeline?.stages || [];
  const totalValue = stages.reduce((acc: number, s: any) => acc + (s.total_value || 0), 0);
  const totalLeads = stages.reduce((acc: number, s: any) => acc + (s.count || 0), 0);

  // Build stage map keyed by index
  const stageMap: Record<number, any[]> = {};
  STAGES.forEach(s => { stageMap[s.index] = []; });
  stages.forEach((s: any) => {
    if (stageMap[s.index] !== undefined) {
      stageMap[s.index] = s.leads || [];
    }
  });

  // Filter by search
  const filtered = (leads: any[]) =>
    search
      ? leads.filter(l =>
          l.title?.toLowerCase().includes(search.toLowerCase()) ||
          l.company_name?.toLowerCase().includes(search.toLowerCase()) ||
          l.contact_name?.toLowerCase().includes(search.toLowerCase())
        )
      : leads;

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-start justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Sales Pipeline</h1>
          <p className="text-gray-500 text-sm mt-0.5">
            {totalLeads} leads · {formatCurrency(totalValue)} total value
          </p>
        </div>
        <div className="flex items-center gap-3">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400 pointer-events-none" />
            <input
              className="pl-9 pr-4 py-2 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-violet-500 bg-white w-56"
              placeholder="Search leads..."
              value={search}
              onChange={e => setSearch(e.target.value)}
            />
          </div>
          <Link href="/crm/leads?new=1">
            <button className="px-4 py-2 bg-violet-600 text-white rounded-xl text-sm font-medium hover:bg-violet-700 transition-colors">
              + New Lead
            </button>
          </Link>
        </div>
      </div>

      {/* Stage Summary Bar */}
      {!isLoading && stages.length > 0 && (
        <div className="grid grid-cols-6 gap-2">
          {STAGES.map(stage => {
            const stageData = stages.find((s: any) => s.index === stage.index);
            return (
              <div key={stage.index} className={`${stage.light} ${stage.border} border rounded-xl p-3 text-center`}>
                <p className={`text-lg font-bold ${stage.text}`}>{stageData?.count || 0}</p>
                <p className="text-xs text-gray-500 font-medium">{stage.name}</p>
                <p className="text-xs text-gray-400 mt-0.5">{formatCurrency(stageData?.total_value || 0)}</p>
              </div>
            );
          })}
        </div>
      )}

      {/* Kanban Board */}
      {isLoading ? (
        <div className="flex gap-4 overflow-x-auto pb-4">
          {STAGES.map(s => (
            <div key={s.index} className="w-64 shrink-0">
              <div className="h-8 bg-gray-100 rounded-lg animate-pulse mb-3" />
              {[...Array(3)].map((_, i) => (
                <div key={i} className="h-28 bg-gray-100 rounded-xl animate-pulse mb-2" />
              ))}
            </div>
          ))}
        </div>
      ) : (
        <div className="flex gap-4 overflow-x-auto pb-4 -mx-1 px-1">
          {STAGES.map(stage => {
            const leads = filtered(stageMap[stage.index] || []);
            return (
              <div key={stage.index} className="w-64 shrink-0 flex flex-col">
                {/* Column Header */}
                <div className={`flex items-center justify-between px-3 py-2.5 rounded-xl ${stage.light} border ${stage.border} mb-3`}>
                  <div className="flex items-center gap-2">
                    <div className={`h-2.5 w-2.5 rounded-full ${stage.color}`} />
                    <span className={`text-sm font-semibold ${stage.text}`}>{stage.name}</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className={`text-xs font-bold px-1.5 py-0.5 rounded-full bg-white/70 ${stage.text}`}>
                      {leads.length}
                    </span>
                  </div>
                </div>

                {/* Stage value */}
                <div className="px-1 mb-2 flex items-center gap-1">
                  <TrendingUp className="h-3 w-3 text-gray-400" />
                  <span className="text-xs text-gray-500">
                    {formatCurrency(stageMap[stage.index]?.reduce((a: number, l: any) => a + (l.value || 0), 0) || 0)}
                  </span>
                </div>

                {/* Lead Cards */}
                <div className="space-y-2 flex-1">
                  {leads.length === 0 ? (
                    <div className="border-2 border-dashed border-gray-200 rounded-xl py-8 text-center">
                      <p className="text-xs text-gray-400">No leads</p>
                    </div>
                  ) : (
                    leads.map((lead: any) => (
                      <Link key={lead.id} href={`/crm/leads?id=${lead.id}`}>
                        <LeadCard lead={lead} stage={stage} />
                      </Link>
                    ))
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

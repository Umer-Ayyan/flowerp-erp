'use client';

import { useState, useEffect } from 'react';
import { Shield, ChevronDown, ChevronRight, Download } from 'lucide-react';
import { api } from '@/lib/api';
import { PageHeader } from '@/components/ui/PageHeader';
import { Button } from '@/components/ui/Button';

interface AuditEntry {
  id: string;
  timestamp: string;
  user: string;
  action: 'Created' | 'Updated' | 'Deleted';
  module: string;
  record_id: string;
  details: string;
  old_value?: Record<string, unknown>;
  new_value?: Record<string, unknown>;
}

const ACTION_COLORS: Record<string, string> = {
  Created: 'bg-green-500/10 text-green-400 border-green-500/20',
  Updated: 'bg-blue-500/10 text-blue-400 border-blue-500/20',
  Deleted: 'bg-red-500/10 text-red-400 border-red-500/20',
};

const MODULES = ['', 'Sales', 'Inventory', 'Finance', 'HR', 'Procurement', 'Settings'];
const ACTIONS = ['', 'Created', 'Updated', 'Deleted'];

export default function AuditLogPage() {
  const [entries, setEntries] = useState<AuditEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const [filters, setFilters] = useState({ dateFrom: '', dateTo: '', user: '', module: '', action: '' });

  useEffect(() => {
    setLoading(true);
    const params = new URLSearchParams();
    if (filters.dateFrom) params.set('date_from', filters.dateFrom);
    if (filters.dateTo) params.set('date_to', filters.dateTo);
    if (filters.user) params.set('user', filters.user);
    if (filters.module) params.set('module', filters.module);
    if (filters.action) params.set('action', filters.action);

    api.get(`/settings/audit-log?${params}`)
      .then(r => setEntries(r.data?.items || r.data || []))
      .catch(() => setEntries([]))
      .finally(() => setLoading(false));
  }, [filters]);

  function toggleExpand(id: string) {
    setExpanded(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  }

  function exportCSV() {
    const headers = ['Timestamp', 'User', 'Action', 'Module', 'Record ID', 'Details'];
    const rows = entries.map(e => [
      e.timestamp, e.user, e.action, e.module, e.record_id, e.details
    ].map(v => `"${String(v).replace(/"/g, '""')}"`).join(','));
    const csv = [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = `audit-log-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click(); URL.revokeObjectURL(url);
  }

  function setFilter(key: keyof typeof filters, value: string) {
    setFilters(prev => ({ ...prev, [key]: value }));
  }

  return (
    <div>
      <PageHeader
        title="Audit Log"
        subtitle="Track all system changes and user actions"
        actions={
          <Button variant="secondary" size="sm" icon={<Download className="w-4 h-4" />} onClick={exportCSV}>
            Export CSV
          </Button>
        }
      />

      {/* Filters */}
      <div className="bg-gray-900/50 border border-white/10 rounded-2xl p-4 mb-6">
        <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
          <input
            type="date"
            value={filters.dateFrom}
            onChange={e => setFilter('dateFrom', e.target.value)}
            className="bg-gray-800 border border-white/10 rounded-lg px-3 py-2 text-white text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            placeholder="From date"
          />
          <input
            type="date"
            value={filters.dateTo}
            onChange={e => setFilter('dateTo', e.target.value)}
            className="bg-gray-800 border border-white/10 rounded-lg px-3 py-2 text-white text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
          <input
            value={filters.user}
            onChange={e => setFilter('user', e.target.value)}
            placeholder="Filter by user..."
            className="bg-gray-800 border border-white/10 rounded-lg px-3 py-2 text-white text-sm placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
          <select
            value={filters.module}
            onChange={e => setFilter('module', e.target.value)}
            className="bg-gray-800 border border-white/10 rounded-lg px-3 py-2 text-white text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            {MODULES.map(m => <option key={m} value={m}>{m || 'All Modules'}</option>)}
          </select>
          <select
            value={filters.action}
            onChange={e => setFilter('action', e.target.value)}
            className="bg-gray-800 border border-white/10 rounded-lg px-3 py-2 text-white text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            {ACTIONS.map(a => <option key={a} value={a}>{a || 'All Actions'}</option>)}
          </select>
        </div>
      </div>

      <div className="bg-gray-900/50 border border-white/10 rounded-2xl overflow-hidden">
        {loading ? (
          <div className="py-16 text-center text-gray-400">Loading audit log...</div>
        ) : entries.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-24 text-center">
            <div className="w-16 h-16 rounded-full bg-gray-800 flex items-center justify-center mb-4">
              <Shield className="w-8 h-8 text-gray-500" />
            </div>
            <p className="text-white font-medium text-lg">No audit entries found</p>
            <p className="text-gray-400 text-sm mt-1">System changes will appear here</p>
          </div>
        ) : (
          <table className="w-full">
            <thead>
              <tr className="text-left text-xs text-gray-400 border-b border-white/10">
                <th className="px-4 py-3 w-6"></th>
                <th className="px-4 py-3 font-medium">Timestamp</th>
                <th className="px-4 py-3 font-medium">User</th>
                <th className="px-4 py-3 font-medium">Action</th>
                <th className="px-4 py-3 font-medium">Module</th>
                <th className="px-4 py-3 font-medium">Record ID</th>
                <th className="px-4 py-3 font-medium">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {entries.map(entry => (
                <>
                  <tr
                    key={entry.id}
                    onClick={() => (entry.old_value || entry.new_value) && toggleExpand(entry.id)}
                    className={`hover:bg-white/5 transition-colors ${(entry.old_value || entry.new_value) ? 'cursor-pointer' : ''}`}
                  >
                    <td className="px-4 py-3 text-gray-500">
                      {(entry.old_value || entry.new_value) && (
                        expanded.has(entry.id) ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />
                      )}
                    </td>
                    <td className="px-4 py-3 text-gray-400 text-xs font-mono whitespace-nowrap">
                      {new Date(entry.timestamp).toLocaleString()}
                    </td>
                    <td className="px-4 py-3 text-white text-sm">{entry.user}</td>
                    <td className="px-4 py-3">
                      <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium border ${ACTION_COLORS[entry.action] || ''}`}>
                        {entry.action}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-gray-300 text-sm">{entry.module}</td>
                    <td className="px-4 py-3 text-gray-400 text-xs font-mono">{entry.record_id}</td>
                    <td className="px-4 py-3 text-gray-400 text-sm max-w-xs truncate">{entry.details}</td>
                  </tr>
                  {expanded.has(entry.id) && (entry.old_value || entry.new_value) && (
                    <tr key={`${entry.id}-expand`} className="bg-gray-800/50">
                      <td colSpan={7} className="px-8 py-4">
                        <div className="grid grid-cols-2 gap-4">
                          {entry.old_value && (
                            <div>
                              <p className="text-xs font-semibold text-red-400 mb-2">Old Value</p>
                              <pre className="text-xs text-gray-300 bg-gray-900 rounded-lg p-3 overflow-auto max-h-48">
                                {JSON.stringify(entry.old_value, null, 2)}
                              </pre>
                            </div>
                          )}
                          {entry.new_value && (
                            <div>
                              <p className="text-xs font-semibold text-green-400 mb-2">New Value</p>
                              <pre className="text-xs text-gray-300 bg-gray-900 rounded-lg p-3 overflow-auto max-h-48">
                                {JSON.stringify(entry.new_value, null, 2)}
                              </pre>
                            </div>
                          )}
                        </div>
                      </td>
                    </tr>
                  )}
                </>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}

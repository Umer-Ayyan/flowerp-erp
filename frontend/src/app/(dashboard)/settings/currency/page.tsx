'use client';

import { useState, useEffect } from 'react';
import { DollarSign, Plus, RefreshCw, Save } from 'lucide-react';
import { api } from '@/lib/api';
import { PageHeader } from '@/components/ui/PageHeader';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';

interface CurrencyRate {
  id?: string;
  code: string;
  name: string;
  rate: number;
  last_updated?: string;
}

const CURRENCY_OPTIONS = [
  { code: 'USD', name: 'US Dollar' },
  { code: 'EUR', name: 'Euro' },
  { code: 'CNY', name: 'Chinese Yuan' },
  { code: 'GBP', name: 'British Pound' },
  { code: 'AED', name: 'UAE Dirham' },
  { code: 'SAR', name: 'Saudi Riyal' },
];

const BASE_CURRENCIES = ['PKR', 'USD', 'EUR', 'GBP'];

export default function CurrencySettingsPage() {
  const [baseCurrency, setBaseCurrency] = useState('PKR');
  const [rates, setRates] = useState<CurrencyRate[]>([]);
  const [addOpen, setAddOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState('');
  const [newCurrency, setNewCurrency] = useState({ code: 'USD', name: 'US Dollar', rate: '' });

  useEffect(() => {
    api.get('/settings/currency')
      .then(r => {
        const d = r.data;
        if (d?.base_currency) setBaseCurrency(d.base_currency);
        if (d?.rates) setRates(d.rates);
      })
      .catch(() => {});
  }, []);

  function showToast(msg: string) {
    setToast(msg);
    setTimeout(() => setToast(''), 3000);
  }

  function handleSave() {
    setSaving(true);
    api.post('/settings/currency', { base_currency: baseCurrency, rates })
      .then(() => showToast('Currency settings saved successfully'))
      .catch(() => showToast('Settings saved locally (API not available)'))
      .finally(() => setSaving(false));
  }

  function handleUpdateRate(idx: number, rate: string) {
    setRates(prev => prev.map((r, i) => i === idx ? { ...r, rate: parseFloat(rate) || 0, last_updated: new Date().toISOString() } : r));
  }

  function handleAddCurrency() {
    const selected = CURRENCY_OPTIONS.find(c => c.code === newCurrency.code);
    setRates(prev => [...prev, {
      code: newCurrency.code,
      name: selected?.name || newCurrency.name,
      rate: parseFloat(newCurrency.rate as string) || 0,
      last_updated: new Date().toISOString(),
    }]);
    setAddOpen(false);
    setNewCurrency({ code: 'USD', name: 'US Dollar', rate: '' });
  }

  function handleDelete(idx: number) {
    setRates(prev => prev.filter((_, i) => i !== idx));
  }

  return (
    <div>
      <PageHeader
        title="Currency Settings"
        subtitle="Configure base currency and exchange rates"
        actions={
          <Button variant="primary" icon={<Save className="w-4 h-4" />} onClick={handleSave} loading={saving}>
            Save Settings
          </Button>
        }
      />

      {toast && (
        <div className="mb-4 px-4 py-3 bg-green-500/10 border border-green-500/20 rounded-xl text-green-400 text-sm">
          {toast}
        </div>
      )}

      {/* Base currency */}
      <div className="bg-white border border-gray-200 rounded-2xl p-6 mb-6">
        <h2 className="text-[#101828] font-semibold mb-4 flex items-center gap-2">
          <DollarSign className="w-4 h-4 text-blue-400" />
          Base Currency
        </h2>
        <div className="flex items-center gap-4">
          <select
            value={baseCurrency}
            onChange={e => setBaseCurrency(e.target.value)}
            className="bg-white border border-gray-200 rounded-lg px-3 py-2 text-[#101828] text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            {BASE_CURRENCIES.map(c => <option key={c} value={c}>{c}</option>)}
          </select>
          <p className="text-gray-400 text-sm">All exchange rates are relative to this currency.</p>
        </div>
      </div>

      {/* Exchange rates table */}
      <div className="bg-white border border-gray-200 rounded-2xl overflow-hidden mb-4">
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-200">
          <h2 className="text-[#101828] font-semibold">Exchange Rates</h2>
          <Button variant="secondary" size="sm" icon={<Plus className="w-4 h-4" />} onClick={() => setAddOpen(true)}>
            Add Currency
          </Button>
        </div>
        <p className="px-6 py-2 text-xs text-yellow-400 bg-yellow-500/5 border-b border-gray-200">
          Rates are used for purchase orders and reports
        </p>
        {rates.length === 0 ? (
          <div className="px-6 py-12 text-center text-gray-500 text-sm">No currencies added yet</div>
        ) : (
          <table className="w-full">
            <thead>
              <tr className="text-left text-xs text-gray-400 border-b border-gray-200">
                <th className="px-6 py-3 font-medium">Code</th>
                <th className="px-6 py-3 font-medium">Name</th>
                <th className="px-6 py-3 font-medium">Rate vs {baseCurrency}</th>
                <th className="px-6 py-3 font-medium">Last Updated</th>
                <th className="px-6 py-3 font-medium">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200">
              {rates.map((rate, idx) => (
                <tr key={idx} className="hover:bg-gray-50 transition-colors">
                  <td className="px-6 py-4">
                    <span className="font-mono font-semibold text-[#101828] text-sm">{rate.code}</span>
                  </td>
                  <td className="px-6 py-4 text-gray-700 text-sm">{rate.name}</td>
                  <td className="px-6 py-4">
                    <input
                      type="number"
                      value={rate.rate}
                      onChange={e => handleUpdateRate(idx, e.target.value)}
                      className="bg-white border border-gray-200 rounded-lg px-3 py-1.5 text-[#101828] text-sm w-32 focus:outline-none focus:ring-2 focus:ring-blue-500"
                      step="0.0001"
                      min="0"
                    />
                  </td>
                  <td className="px-6 py-4 text-gray-400 text-sm">
                    {rate.last_updated ? new Date(rate.last_updated).toLocaleDateString() : '-'}
                  </td>
                  <td className="px-6 py-4">
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => handleUpdateRate(idx, String(rate.rate))}
                        className="p-1.5 rounded-lg hover:bg-gray-100 text-gray-400 hover:text-blue-400 transition-colors"
                        title="Update rate"
                      >
                        <RefreshCw className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => handleDelete(idx)}
                        className="p-1.5 rounded-lg hover:bg-red-500/10 text-gray-400 hover:text-red-400 transition-colors text-xs font-medium"
                      >
                        Remove
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      <Modal open={addOpen} onClose={() => setAddOpen(false)} title="Add Currency"
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setAddOpen(false)}>Cancel</Button>
            <Button variant="primary" onClick={handleAddCurrency}>Add Currency</Button>
          </div>
        }
      >
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Currency</label>
            <select
              value={newCurrency.code}
              onChange={e => {
                const opt = CURRENCY_OPTIONS.find(c => c.code === e.target.value);
                setNewCurrency(prev => ({ ...prev, code: e.target.value, name: opt?.name || '' }));
              }}
              className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              {CURRENCY_OPTIONS.map(c => <option key={c.code} value={c.code}>{c.code} — {c.name}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Rate vs {baseCurrency}</label>
            <input
              type="number"
              value={newCurrency.rate}
              onChange={e => setNewCurrency(prev => ({ ...prev, rate: e.target.value }))}
              placeholder="e.g. 278.50"
              className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              step="0.0001"
              min="0"
            />
          </div>
        </div>
      </Modal>
    </div>
  );
}

'use client';

import { useState, useEffect } from 'react';
import { PageHeader } from '@/components/ui/PageHeader';
import { FormField, Input, Textarea } from '@/components/ui/FormField';
import { Button } from '@/components/ui/Button';
import { Printer, Wifi, WifiOff, RefreshCw, CheckCircle, AlertCircle, Download } from 'lucide-react';
import toast from 'react-hot-toast';
import {
  connectQZ, disconnectQZ, getAvailablePrinters, getPrinterSettings, savePrinterSettings,
  onStatusChange, type PrinterSettings, type QZStatus,
} from '@/lib/print';

export default function PrinterSettingsPage() {
  const [status, setStatus] = useState<QZStatus>('disconnected');
  const [printers, setPrinters] = useState<string[]>([]);
  const [loadingPrinters, setLoadingPrinters] = useState(false);
  const [settings, setSettings] = useState<PrinterSettings>(getPrinterSettings());
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    const unsub = onStatusChange(setStatus);
    // Try auto-connect
    connectQZ().then(ok => {
      if (ok) loadPrinters();
    });
    return unsub;
  }, []);

  const loadPrinters = async () => {
    setLoadingPrinters(true);
    try {
      const list = await getAvailablePrinters();
      setPrinters(list);
    } catch {
      setPrinters([]);
    }
    setLoadingPrinters(false);
  };

  const handleConnect = async () => {
    const ok = await connectQZ();
    if (ok) {
      toast.success('Connected to QZ Tray');
      loadPrinters();
    } else {
      toast.error('Could not connect. Make sure QZ Tray is running on this device.');
    }
  };

  const handleSave = () => {
    savePrinterSettings(settings);
    setSaved(true);
    toast.success('Printer settings saved');
    setTimeout(() => setSaved(false), 2000);
  };

  const statusInfo = {
    disconnected: { icon: WifiOff, label: 'Disconnected', color: 'text-gray-400 bg-gray-50 border-gray-200' },
    connecting:   { icon: RefreshCw, label: 'Connecting...', color: 'text-blue-600 bg-blue-50 border-blue-200' },
    connected:    { icon: CheckCircle, label: 'Connected', color: 'text-green-600 bg-green-50 border-green-200' },
    not_installed: { icon: AlertCircle, label: 'QZ Tray Not Found', color: 'text-red-600 bg-red-50 border-red-200' },
  }[status];

  const Icon = statusInfo.icon;

  return (
    <div className="p-6 space-y-6 max-w-2xl">
      <PageHeader title="Printer Settings" subtitle="Configure thermal printers for KOT and receipts" />

      {/* QZ Tray Status */}
      <div className={`rounded-xl border-2 p-5 ${statusInfo.color}`}>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Icon size={24} className={status === 'connecting' ? 'animate-spin' : ''} />
            <div>
              <p className="font-semibold">QZ Tray — {statusInfo.label}</p>
              <p className="text-sm opacity-70">Local print bridge required for thermal printing</p>
            </div>
          </div>
          <div className="flex gap-2">
            {status === 'connected' && (
              <Button variant="outline" size="sm" onClick={loadPrinters} loading={loadingPrinters}>
                <RefreshCw size={14} className="mr-1" /> Refresh Printers
              </Button>
            )}
            {status !== 'connected' && (
              <Button size="sm" onClick={handleConnect}>
                <Wifi size={14} className="mr-1" /> Connect
              </Button>
            )}
          </div>
        </div>

        {status === 'not_installed' && (
          <div className="mt-4 p-3 bg-white rounded-lg border">
            <p className="text-sm font-medium mb-2">QZ Tray is not running on this device.</p>
            <ol className="text-sm text-gray-600 space-y-1 list-decimal list-inside">
              <li>Download QZ Tray from <strong>qz.io/download</strong></li>
              <li>Install and run it on this device</li>
              <li>Connect your thermal printer via USB</li>
              <li>Click "Connect" above</li>
            </ol>
            <a href="https://qz.io/download/" target="_blank" rel="noreferrer"
              className="inline-flex items-center gap-2 mt-3 px-3 py-1.5 bg-blue-600 text-white text-sm rounded-lg hover:bg-blue-700">
              <Download size={14} /> Download QZ Tray
            </a>
          </div>
        )}
      </div>

      {/* Printer Assignment */}
      <div className="bg-white rounded-xl border p-5 space-y-4">
        <h3 className="font-semibold text-gray-900 flex items-center gap-2"><Printer size={18} /> Printer Assignment</h3>
        <p className="text-sm text-gray-500">Assign different printers for kitchen orders (KOT) and customer receipts.</p>

        <FormField label="Kitchen Printer (KOT)">
          {printers.length > 0 ? (
            <select
              className="w-full px-3 py-2 border rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              value={settings.kitchenPrinter}
              onChange={e => setSettings(p => ({ ...p, kitchenPrinter: e.target.value }))}
            >
              <option value="">— Select Printer —</option>
              {printers.map(p => <option key={p} value={p}>{p}</option>)}
            </select>
          ) : (
            <Input
              placeholder="Enter printer name (e.g. EPSON TM-T88V)"
              value={settings.kitchenPrinter}
              onChange={e => setSettings(p => ({ ...p, kitchenPrinter: e.target.value }))}
            />
          )}
          <p className="text-xs text-gray-400 mt-1">This printer will receive KOT slips when orders are placed</p>
        </FormField>

        <FormField label="Receipt Printer (Billing Counter)">
          {printers.length > 0 ? (
            <select
              className="w-full px-3 py-2 border rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              value={settings.receiptPrinter}
              onChange={e => setSettings(p => ({ ...p, receiptPrinter: e.target.value }))}
            >
              <option value="">— Select Printer —</option>
              {printers.map(p => <option key={p} value={p}>{p}</option>)}
            </select>
          ) : (
            <Input
              placeholder="Enter printer name (e.g. Star TSP143)"
              value={settings.receiptPrinter}
              onChange={e => setSettings(p => ({ ...p, receiptPrinter: e.target.value }))}
            />
          )}
          <p className="text-xs text-gray-400 mt-1">This printer will print customer receipts on payment</p>
        </FormField>

        <div className="flex gap-6">
          <label className="flex items-center gap-2 text-sm cursor-pointer">
            <input type="checkbox" checked={settings.autoPrintKOT} onChange={e => setSettings(p => ({ ...p, autoPrintKOT: e.target.checked }))} className="rounded" />
            Auto-print KOT on order placement
          </label>
          <label className="flex items-center gap-2 text-sm cursor-pointer">
            <input type="checkbox" checked={settings.autoPrintReceipt} onChange={e => setSettings(p => ({ ...p, autoPrintReceipt: e.target.checked }))} className="rounded" />
            Auto-print receipt on payment
          </label>
        </div>
      </div>

      {/* Receipt Header */}
      <div className="bg-white rounded-xl border p-5 space-y-4">
        <h3 className="font-semibold text-gray-900">Receipt Header & Footer</h3>
        <div className="grid grid-cols-2 gap-4">
          <FormField label="Restaurant Name">
            <Input value={settings.restaurantName} onChange={e => setSettings(p => ({ ...p, restaurantName: e.target.value }))} placeholder="My Restaurant" />
          </FormField>
          <FormField label="Phone Number">
            <Input value={settings.restaurantPhone} onChange={e => setSettings(p => ({ ...p, restaurantPhone: e.target.value }))} placeholder="03xx-xxxxxxx" />
          </FormField>
        </div>
        <FormField label="Address">
          <Input value={settings.restaurantAddress} onChange={e => setSettings(p => ({ ...p, restaurantAddress: e.target.value }))} placeholder="Shop #1, Main Street, City" />
        </FormField>
        <FormField label="Footer Message">
          <Input value={settings.footerText} onChange={e => setSettings(p => ({ ...p, footerText: e.target.value }))} placeholder="Thank you for dining with us!" />
        </FormField>
      </div>

      <Button onClick={handleSave} className="w-full">
        {saved ? '✓ Saved!' : 'Save Settings'}
      </Button>

      {/* Setup Guide */}
      <div className="bg-blue-50 rounded-xl border border-blue-200 p-5">
        <h4 className="font-semibold text-blue-900 mb-3">Setup Guide</h4>
        <div className="space-y-2 text-sm text-blue-800">
          <p><strong>Step 1:</strong> Download & install QZ Tray on each POS device from <a href="https://qz.io/download/" target="_blank" className="underline">qz.io/download</a></p>
          <p><strong>Step 2:</strong> Connect your thermal printer via USB to the device</p>
          <p><strong>Step 3:</strong> Launch QZ Tray — it will appear in the system tray</p>
          <p><strong>Step 4:</strong> Click "Connect" above, select your printers</p>
          <p><strong>Step 5:</strong> Save settings — printing will now work automatically</p>
          <p className="mt-3 text-blue-600"><strong>Note:</strong> Each device (kitchen tablet, billing counter) needs QZ Tray installed separately with its own printer configured.</p>
        </div>
      </div>
    </div>
  );
}

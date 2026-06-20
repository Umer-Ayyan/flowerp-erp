'use client';

import { useState, useEffect } from 'react';
import { PageHeader } from '@/components/ui/PageHeader';
import { FormField, Input } from '@/components/ui/FormField';
import { Button } from '@/components/ui/Button';
import { Printer, FileText } from 'lucide-react';
import toast from 'react-hot-toast';
import { getPrintSettings, savePrintSettings, type PrintSettings, printKOT, printReceipt } from '@/lib/print';

const DEMO_ORDER = {
  order_no: 'ORD-00001',
  order_type: 'dine_in',
  waiter: 'Ahmed',
  notes: 'Less spicy',
  created_at: new Date().toISOString(),
  items: [
    { qty: 2, item_name: 'Chicken Burger', unit_price: 450, line_total: 900 },
    { qty: 1, item_name: 'Fries (Large)', unit_price: 200, line_total: 200 },
    { qty: 2, item_name: 'Cold Drink', unit_price: 100, line_total: 200 },
  ],
  subtotal: 1300,
  discount_pct: 10,
  discount_amount: 130,
  tax_amount: 0,
  total: 1170,
  payment_method: 'cash',
  paid_at: new Date().toISOString(),
};

export default function PrintSettingsPage() {
  const [settings, setSettings] = useState<PrintSettings>(getPrintSettings());
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    setSettings(getPrintSettings());
  }, []);

  const handleSave = () => {
    savePrintSettings(settings);
    setSaved(true);
    toast.success('Settings saved');
    setTimeout(() => setSaved(false), 2000);
  };

  return (
    <div className="p-6 space-y-6 max-w-xl">
      <PageHeader title="Print Settings" subtitle="Configure receipt and KOT slips" />

      {/* Auto Print */}
      <div className="bg-white rounded-xl border p-5 space-y-4">
        <h3 className="font-semibold text-gray-900 flex items-center gap-2">
          <Printer size={18} /> Auto Print
        </h3>
        <div className="space-y-3">
          <label className="flex items-center justify-between cursor-pointer">
            <div>
              <p className="text-sm font-medium text-gray-900">KOT — Auto print on order</p>
              <p className="text-xs text-gray-500">Kitchen slip prints automatically when order is placed</p>
            </div>
            <div className="relative">
              <input type="checkbox" className="sr-only peer" checked={settings.autoPrintKOT} onChange={e => setSettings(p => ({ ...p, autoPrintKOT: e.target.checked }))} />
              <div className="w-11 h-6 bg-gray-200 peer-checked:bg-blue-600 rounded-full transition-colors peer-focus:ring-2 peer-focus:ring-blue-300" />
              <div className="absolute top-0.5 left-0.5 w-5 h-5 bg-white rounded-full shadow transition-transform peer-checked:translate-x-5" />
            </div>
          </label>
          <label className="flex items-center justify-between cursor-pointer">
            <div>
              <p className="text-sm font-medium text-gray-900">Receipt — Auto print on payment</p>
              <p className="text-xs text-gray-500">Customer receipt prints automatically when order is paid</p>
            </div>
            <div className="relative">
              <input type="checkbox" className="sr-only peer" checked={settings.autoPrintReceipt} onChange={e => setSettings(p => ({ ...p, autoPrintReceipt: e.target.checked }))} />
              <div className="w-11 h-6 bg-gray-200 peer-checked:bg-blue-600 rounded-full transition-colors peer-focus:ring-2 peer-focus:ring-blue-300" />
              <div className="absolute top-0.5 left-0.5 w-5 h-5 bg-white rounded-full shadow transition-transform peer-checked:translate-x-5" />
            </div>
          </label>
        </div>
      </div>

      {/* Restaurant Info */}
      <div className="bg-white rounded-xl border p-5 space-y-4">
        <h3 className="font-semibold text-gray-900 flex items-center gap-2">
          <FileText size={18} /> Receipt Header
        </h3>
        <FormField label="Restaurant Name">
          <Input value={settings.restaurantName} onChange={e => setSettings(p => ({ ...p, restaurantName: e.target.value }))} placeholder="My Restaurant" />
        </FormField>
        <FormField label="Address">
          <Input value={settings.restaurantAddress} onChange={e => setSettings(p => ({ ...p, restaurantAddress: e.target.value }))} placeholder="Shop #1, Main Street, Lahore" />
        </FormField>
        <FormField label="Phone">
          <Input value={settings.restaurantPhone} onChange={e => setSettings(p => ({ ...p, restaurantPhone: e.target.value }))} placeholder="0300-0000000" />
        </FormField>
        <FormField label="Footer Message">
          <Input value={settings.footerText} onChange={e => setSettings(p => ({ ...p, footerText: e.target.value }))} placeholder="Thank you for dining with us!" />
        </FormField>
      </div>

      <div className="flex gap-3">
        <Button onClick={handleSave} className="flex-1">
          {saved ? '✓ Saved!' : 'Save Settings'}
        </Button>
        <Button variant="secondary" onClick={() => printKOT(DEMO_ORDER, 'T-5')}>
          <Printer size={14} className="mr-1" /> Test KOT
        </Button>
        <Button variant="secondary" onClick={() => printReceipt(DEMO_ORDER, 'T-5')}>
          <Printer size={14} className="mr-1" /> Test Receipt
        </Button>
      </div>

      {/* How it works */}
      <div className="bg-gray-50 rounded-xl border p-5 text-sm text-gray-600 space-y-2">
        <p className="font-semibold text-gray-900">How printing works</p>
        <p>✅ Works with <strong>any printer</strong> — thermal, laser, or inkjet</p>
        <p>✅ <strong>No software to install</strong> — uses your browser's built-in print</p>
        <p>✅ For thermal printer — set it as <strong>default printer</strong> on this device, then prints automatically</p>
        <p>✅ Print window opens, slip prints, window closes — all in 1 second</p>
      </div>
    </div>
  );
}

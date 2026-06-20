/**
 * FlowERP Print Service
 * Uses browser window.print() — works with any printer, no setup required
 */

import { printKOT as _printKOT, printReceipt as _printReceipt } from './browser-print';
import toast from 'react-hot-toast';

export interface PrintSettings {
  restaurantName: string;
  restaurantAddress: string;
  restaurantPhone: string;
  footerText: string;
  autoPrintKOT: boolean;
  autoPrintReceipt: boolean;
}

const SETTINGS_KEY = 'flowerp_print_settings';

export function getPrintSettings(): PrintSettings {
  if (typeof window === 'undefined') return defaultSettings();
  try {
    const s = localStorage.getItem(SETTINGS_KEY);
    return s ? { ...defaultSettings(), ...JSON.parse(s) } : defaultSettings();
  } catch { return defaultSettings(); }
}

export function savePrintSettings(s: PrintSettings): void {
  if (typeof window !== 'undefined')
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(s));
}

function defaultSettings(): PrintSettings {
  return {
    restaurantName: 'Restaurant',
    restaurantAddress: '',
    restaurantPhone: '',
    footerText: 'Thank you for dining with us!',
    autoPrintKOT: true,
    autoPrintReceipt: false,
  };
}

export function printKOT(order: any, tableNo?: string): void {
  try {
    _printKOT({
      order_no: order.order_no,
      order_type: order.order_type,
      table_no: tableNo,
      waiter: order.waiter,
      notes: order.notes,
      created_at: order.created_at || new Date().toISOString(),
      items: order.items || [],
    });
  } catch (e) {
    toast.error('Print failed');
  }
}

export function printReceipt(order: any, tableNo?: string): void {
  const settings = getPrintSettings();
  try {
    _printReceipt(
      {
        order_no: order.order_no,
        order_type: order.order_type,
        table_no: tableNo,
        customer_name: order.customer_name,
        items: order.items || [],
        subtotal: order.subtotal,
        discount_pct: order.discount_pct,
        discount_amount: order.discount_amount,
        tax_amount: order.tax_amount,
        total: order.total,
        payment_method: order.payment_method,
        paid_at: order.paid_at,
      },
      {
        name: settings.restaurantName,
        address: settings.restaurantAddress,
        phone: settings.restaurantPhone,
        footer: settings.footerText,
      }
    );
  } catch (e) {
    toast.error('Print failed');
  }
}

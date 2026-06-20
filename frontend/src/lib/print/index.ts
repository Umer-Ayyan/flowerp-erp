/**
 * FlowERP Print Service
 * High-level print functions used throughout the app
 */

import { printRaw, getPrinterSettings, connectQZ } from './qz-service';
import { buildKOT, buildReceipt } from './escpos';
import toast from 'react-hot-toast';

export { connectQZ, getAvailablePrinters, getPrinterSettings, savePrinterSettings, onStatusChange } from './qz-service';
export type { PrinterSettings, QZStatus } from './qz-service';

/** Print KOT to kitchen printer */
export async function printKOT(order: any, tableNo?: string): Promise<void> {
  const settings = getPrinterSettings();

  if (!settings.kitchenPrinter) {
    toast.error('Kitchen printer not configured. Go to Restaurant → Settings.');
    return;
  }

  const doc = buildKOT({
    order_no: order.order_no,
    order_type: order.order_type,
    table_no: tableNo,
    waiter: order.waiter,
    items: order.items || [],
    notes: order.notes,
    created_at: order.created_at || new Date().toISOString(),
  });

  try {
    await printRaw(settings.kitchenPrinter, doc);
    toast.success('KOT sent to kitchen printer ✓');
  } catch (e: any) {
    if (e.message?.includes('not connected')) {
      toast.error('QZ Tray not running. Please start QZ Tray on this device.');
    } else {
      toast.error('Print failed: ' + e.message);
    }
  }
}

/** Print receipt/bill to counter printer */
export async function printReceipt(order: any, tableNo?: string): Promise<void> {
  const settings = getPrinterSettings();

  if (!settings.receiptPrinter) {
    toast.error('Receipt printer not configured. Go to Restaurant → Settings.');
    return;
  }

  const doc = buildReceipt(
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
      restaurantName: settings.restaurantName,
      restaurantAddress: settings.restaurantAddress,
      restaurantPhone: settings.restaurantPhone,
      footerText: settings.footerText,
    }
  );

  try {
    await printRaw(settings.receiptPrinter, doc);
    toast.success('Receipt printed ✓');
  } catch (e: any) {
    if (e.message?.includes('not connected')) {
      toast.error('QZ Tray not running. Please start QZ Tray on this device.');
    } else {
      toast.error('Print failed: ' + e.message);
    }
  }
}
